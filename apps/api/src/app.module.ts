import { Global, Module } from '@nestjs/common';
import { ENV, loadEnv } from './config/env';
import { EmailModule } from './modules/email/email.module';
import { HealthController } from './modules/health/health.controller';

@Global()
@Module({
  providers: [{ provide: ENV, useFactory: () => loadEnv() }],
  exports: [ENV],
})
class ConfigModule {}

/**
 * Módulos de domínio (ver docs/arquitetura.md): identity, contacts, consent, imports,
 * sending-infra, email, campaigns, tracking, whatsapp, automation, content, integrations.
 * Entram um por sprint, cada um com serviço público, eventos e tabelas próprias.
 */
@Module({
  imports: [ConfigModule, EmailModule],
  controllers: [HealthController],
})
export class AppModule {}
