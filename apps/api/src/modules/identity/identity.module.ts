import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { ENV, type Env } from '../../config/env';
import { AuditModule } from '../audit/audit.module';
import { AuthService } from './auth.service';
import { AbilityGuard, JwtAuthGuard } from './guards';
import { AuthController, UsersController } from './identity.controllers';
import { ACCESS_SIGNER, AccessTokenSigner } from './tokens';
import { UsersService } from './users.service';

@Module({
  imports: [AuditModule, ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }])],
  controllers: [AuthController, UsersController],
  providers: [
    AuthService,
    UsersService,
    {
      provide: ACCESS_SIGNER,
      inject: [ENV],
      useFactory: (env: Env) => new AccessTokenSigner(env.JWT_ACCESS_SECRET, env.JWT_ACCESS_TTL_SECONDS),
    },
    // Ordem importa: primeiro autentica, depois checa permissão.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AbilityGuard },
  ],
})
export class IdentityModule {}
