import { Module } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { ENV, type Env } from '../../config/env';
import { EMAIL_TRANSPORT } from './email-transport';
import { SmtpTransport } from './transports/smtp.transport';
import { InMemoryCounterStore, SendQuota } from './send-quota';

@Module({
  providers: [
    {
      provide: EMAIL_TRANSPORT,
      inject: [ENV],
      useFactory: (env: Env) =>
        new SmtpTransport(
          createTransport({
            host: env.SMTP_HOST,
            port: env.SMTP_PORT,
            secure: env.SMTP_SECURE,
            requireTLS: !env.SMTP_SECURE && env.NODE_ENV === 'production',
            auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
            pool: true,
            maxConnections: 5,
          }),
          { id: 'default-smtp', maxRecipientsPerMessage: env.SMTP_MAX_RECIPIENTS_PER_MSG },
        ),
    },
    {
      provide: SendQuota,
      // TODO(sprint 4): trocar por RedisCounterStore (check-and-increment atômico).
      useFactory: () => new SendQuota(new InMemoryCounterStore(), 'default-smtp'),
    },
  ],
  exports: [EMAIL_TRANSPORT, SendQuota],
})
export class EmailModule {}
