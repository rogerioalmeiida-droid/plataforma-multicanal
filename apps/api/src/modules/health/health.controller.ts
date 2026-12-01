import { Controller, Get, Inject } from '@nestjs/common';
import { EMAIL_TRANSPORT, type EmailTransport } from '../email/email-transport';

@Controller('health')
export class HealthController {
  constructor(@Inject(EMAIL_TRANSPORT) private readonly email: EmailTransport) {}

  @Get()
  live() {
    return { status: 'ok' };
  }

  @Get('smtp')
  async smtp() {
    return { provider: this.email.id, reachable: await this.email.verify() };
  }
}
