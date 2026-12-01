import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

/**
 * Entrypoint dos workers (mesmo código e módulos da API, sem servidor HTTP).
 * Os processadores BullMQ (email-send, campaign-dispatch, imports, automation, webhooks)
 * são registrados aqui a partir do sprint 4.
 */
async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  app.enableShutdownHooks();
}

void bootstrap();
