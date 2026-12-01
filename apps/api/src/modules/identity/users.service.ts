import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser, ClientInfo } from '../../common/request-context';
import { AuditService } from '../audit/audit.service';
import { toPublicUser } from './auth.service';
import type { CreateUserDto, UpdateUserDto } from './dto';
import { hashPassword } from './password';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser) {
    const users = await this.prisma.user.findMany({ where: { tenantId: actor.tenantId }, orderBy: { createdAt: 'asc' } });
    return users.map((u) => ({ ...toPublicUser(u), status: u.status, lastLoginAt: u.lastLoginAt }));
  }

  async create(actor: AuthUser, dto: CreateUserDto, client: ClientInfo) {
    if (await this.prisma.user.findUnique({ where: { email: dto.email } })) {
      throw new ConflictException('E-mail já cadastrado');
    }
    const passwordHash = await hashPassword(dto.password);
    const user = await this.prisma.withTenant(actor.tenantId, async (tx) => {
      const created = await tx.user.create({
        data: { tenantId: actor.tenantId, email: dto.email, name: dto.name, role: dto.role, passwordHash },
      });
      await this.audit.record(
        {
          tenantId: actor.tenantId,
          actorUserId: actor.id,
          action: 'user.created',
          resourceType: 'User',
          resourceId: created.id,
          after: { email: created.email, name: created.name, role: created.role },
          ...client,
        },
        tx,
      );
      return created;
    });
    return toPublicUser(user);
  }

  async update(actor: AuthUser, id: string, dto: UpdateUserDto, client: ClientInfo) {
    const target = await this.prisma.user.findFirst({ where: { id, tenantId: actor.tenantId } });
    if (!target) throw new NotFoundException('Usuário não encontrado');

    const losesAdmin =
      target.role === 'admin' && ((dto.role && dto.role !== 'admin') || dto.status === 'disabled');
    if (losesAdmin) {
      const admins = await this.prisma.user.count({
        where: { tenantId: actor.tenantId, role: 'admin', status: 'active' },
      });
      if (admins <= 1) throw new BadRequestException('A empresa precisa ter ao menos um administrador ativo');
    }

    const updated = await this.prisma.withTenant(actor.tenantId, async (tx) => {
      const u = await tx.user.update({ where: { id }, data: { role: dto.role, status: dto.status } });
      if (dto.status === 'disabled') {
        await tx.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      await this.audit.record(
        {
          tenantId: actor.tenantId,
          actorUserId: actor.id,
          action: 'user.updated',
          resourceType: 'User',
          resourceId: id,
          before: { role: target.role, status: target.status },
          after: { role: u.role, status: u.status },
          ...client,
        },
        tx,
      );
      return u;
    });
    return { ...toPublicUser(updated), status: updated.status };
  }
}
