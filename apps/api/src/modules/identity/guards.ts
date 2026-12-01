import { ForbiddenException, Inject, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../../common/request-context';
import { defineAbilityFor, type Action, type Subject } from './abilities';
import { IS_PUBLIC, REQUIRED_ABILITY } from './decorators';
import { ACCESS_SIGNER, AccessTokenSigner } from './tokens';

/**
 * Guard global: toda rota exige access token válido, exceto as marcadas com @Public().
 * Papel e status vêm do banco a cada requisição, então desativar um usuário
 * ou trocar o papel vale imediatamente, sem esperar o token expirar.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    @Inject(ACCESS_SIGNER) private readonly signer: AccessTokenSigner,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = req.get('authorization') ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Token ausente');

    let claims;
    try {
      claims = await this.signer.verify(token);
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado');
    }

    const user = await this.prisma.user.findUnique({ where: { id: claims.sub } });
    if (!user || user.status !== 'active' || user.tenantId !== claims.tid) {
      throw new UnauthorizedException('Usuário inativo');
    }
    req.user = { id: user.id, tenantId: user.tenantId, role: user.role, email: user.email };
    return true;
  }
}

@Injectable()
export class AbilityGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<{ action: Action; subject: Subject } | undefined>(REQUIRED_ABILITY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required) return true;
    const user = ctx.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (!user) throw new UnauthorizedException();
    if (!defineAbilityFor(user.role).can(required.action, required.subject)) {
      throw new ForbiddenException('Sem permissão para esta ação');
    }
    return true;
  }
}
