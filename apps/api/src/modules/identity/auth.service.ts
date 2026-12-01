import { ConflictException, ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { User } from '@prisma/client';
import { ENV, type Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import type { ClientInfo } from '../../common/request-context';
import { AuditService } from '../audit/audit.service';
import type { LoginDto, SignupDto } from './dto';
import { dummyPasswordHash, hashPassword, verifyPassword } from './password';
import { ACCESS_SIGNER, AccessTokenSigner, hashRefreshToken, newRefreshToken } from './tokens';

export interface Session {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  user: PublicUser;
}

export interface PublicUser {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: User['role'];
}

export const toPublicUser = (u: User): PublicUser => ({ id: u.id, tenantId: u.tenantId, name: u.name, email: u.email, role: u.role });

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ACCESS_SIGNER) private readonly signer: AccessTokenSigner,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Cria a empresa (tenant) e o primeiro administrador. Controlado por SIGNUP_ENABLED. */
  async signup(dto: SignupDto, client: ClientInfo): Promise<Session> {
    if (!this.env.SIGNUP_ENABLED) throw new ForbiddenException('Cadastro de novas empresas desativado');

    const exists = await this.prisma.user.findUnique({ where: { email: dto.email } });
    const slugTaken = await this.prisma.tenant.findUnique({ where: { slug: dto.slug } });
    if (exists || slugTaken) throw new ConflictException('E-mail ou identificador da empresa já em uso');

    const passwordHash = await hashPassword(dto.password);
    const user = await this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({ data: { name: dto.companyName, slug: dto.slug } });
      const created = await tx.user.create({
        data: { tenantId: tenant.id, email: dto.email, name: dto.name, passwordHash, role: 'admin' },
      });
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenant.id}, true)`;
      await this.audit.record(
        {
          tenantId: tenant.id,
          actorUserId: created.id,
          action: 'tenant.created',
          resourceType: 'Tenant',
          resourceId: tenant.id,
          after: { name: tenant.name, slug: tenant.slug, adminEmail: created.email },
          ...client,
        },
        tx,
      );
      return created;
    });
    return this.startSession(user, client);
  }

  async login(dto: LoginDto, client: ClientInfo): Promise<Session> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    // Sempre verifica um hash, mesmo sem usuário, para não revelar contas pelo tempo de resposta.
    const ok = await verifyPassword(user?.passwordHash ?? (await dummyPasswordHash()), dto.password);

    if (!user || !ok || user.status !== 'active') {
      if (user) {
        await this.audit.record({
          tenantId: user.tenantId,
          actorUserId: user.id,
          action: 'auth.login.failed',
          resourceType: 'User',
          resourceId: user.id,
          after: { reason: !ok ? 'invalid_password' : 'user_disabled' },
          ...client,
        });
      }
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await this.audit.record({
      tenantId: user.tenantId,
      actorUserId: user.id,
      action: 'auth.login.succeeded',
      resourceType: 'User',
      resourceId: user.id,
      ...client,
    });
    return this.startSession(user, client);
  }

  /**
   * Troca o refresh token por um novo par (rotação). Se um token já trocado for
   * reapresentado, a família inteira é revogada: sinal de que o token vazou.
   */
  async refresh(rawToken: string, client: ClientInfo): Promise<Session> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(rawToken) },
      include: { user: true },
    });
    if (!stored) throw new UnauthorizedException('Sessão inválida');

    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.record({
        tenantId: stored.user.tenantId,
        actorUserId: stored.userId,
        action: 'auth.refresh.reuse_detected',
        resourceType: 'User',
        resourceId: stored.userId,
        after: { familyId: stored.familyId },
        ...client,
      });
      throw new UnauthorizedException('Sessão revogada');
    }
    if (stored.expiresAt <= new Date() || stored.user.status !== 'active') {
      throw new UnauthorizedException('Sessão expirada');
    }

    const next = newRefreshToken();
    const nextId = randomUUID();
    // Revogação condicional: duas trocas simultâneas do mesmo token não geram duas sessões.
    const revoked = await this.prisma.$transaction(async (tx) => {
      const res = await tx.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: new Date(), replacedById: nextId },
      });
      if (res.count !== 1) return false;
      await tx.refreshToken.create({
        data: {
          id: nextId,
          userId: stored.userId,
          familyId: stored.familyId,
          tokenHash: next.hash,
          expiresAt: this.refreshExpiry(),
          ip: client.ip,
          userAgent: client.userAgent,
        },
      });
      return true;
    });
    if (!revoked) throw new UnauthorizedException('Sessão já renovada');

    return {
      accessToken: await this.signAccess(stored.user),
      accessTokenExpiresIn: this.env.JWT_ACCESS_TTL_SECONDS,
      refreshToken: next.raw,
      user: toPublicUser(stored.user),
    };
  }

  /** Encerra a sessão: revoga toda a família do refresh token. */
  async logout(rawToken: string, client: ClientInfo): Promise<void> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(rawToken) },
      include: { user: true },
    });
    if (!stored) return;
    await this.prisma.refreshToken.updateMany({
      where: { familyId: stored.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.record({
      tenantId: stored.user.tenantId,
      actorUserId: stored.userId,
      action: 'auth.logout',
      resourceType: 'User',
      resourceId: stored.userId,
      ...client,
    });
  }

  private async startSession(user: User, client: ClientInfo): Promise<Session> {
    const refresh = newRefreshToken();
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        familyId: randomUUID(),
        tokenHash: refresh.hash,
        expiresAt: this.refreshExpiry(),
        ip: client.ip,
        userAgent: client.userAgent,
      },
    });
    return {
      accessToken: await this.signAccess(user),
      accessTokenExpiresIn: this.env.JWT_ACCESS_TTL_SECONDS,
      refreshToken: refresh.raw,
      user: toPublicUser(user),
    };
  }

  private signAccess(user: User) {
    return this.signer.sign({ sub: user.id, tid: user.tenantId, role: user.role });
  }

  private refreshExpiry() {
    return new Date(Date.now() + this.env.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
  }
}
