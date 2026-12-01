import { Controller, Get, Module, Query } from '@nestjs/common';
import { CurrentUser, type AuthUser } from '../../common/request-context';
import { Can } from '../identity/decorators';
import { AuditService } from './audit.service';

@Controller('audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @Can('read', 'AuditLog')
  list(@CurrentUser() user: AuthUser, @Query('limit') limit?: string) {
    return this.audit.list(user.tenantId, limit ? Number(limit) || 100 : 100);
  }
}

@Module({
  controllers: [AuditController],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
