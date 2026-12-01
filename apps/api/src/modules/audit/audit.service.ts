import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService, type TenantTx } from '../../prisma/prisma.service';

export interface AuditEntry {
  tenantId: string;
  actorUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  ip?: string;
  userAgent?: string;
}

/** Campos que nunca entram na trilha de auditoria. */
const REDACTED = new Set(['passwordHash', 'password', 'tokenHash', 'secret']);

export function redact<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([k]) => !REDACTED.has(k)));
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /** Grava na transação informada (mesmo commit da mudança) ou abre uma própria. */
  async record(entry: AuditEntry, tx?: TenantTx): Promise<void> {
    const data = {
      tenantId: entry.tenantId,
      actorUserId: entry.actorUserId ?? null,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId ?? null,
      before: entry.before,
      after: entry.after,
      ip: entry.ip,
      userAgent: entry.userAgent,
    };
    if (tx) {
      await tx.auditLog.create({ data });
      return;
    }
    await this.prisma.withTenant(entry.tenantId, (t) => t.auditLog.create({ data }));
  }

  list(tenantId: string, limit = 100) {
    return this.prisma.withTenant(tenantId, (tx) =>
      tx.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: Math.min(limit, 500) }),
    );
  }
}
