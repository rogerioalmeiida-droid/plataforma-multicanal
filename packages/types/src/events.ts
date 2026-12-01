import { z } from 'zod';

/** Envelope versionado de todo evento de domínio publicado no barramento interno. */
export const DomainEvent = z.object({
  id: z.string().uuid(),
  type: z.string(), // ex.: "email.sent", "contact.created"
  version: z.number().int().positive(),
  tenantId: z.string().uuid(),
  occurredAt: z.string().datetime(),
  payload: z.record(z.unknown()),
});
export type DomainEvent = z.infer<typeof DomainEvent>;

export const EMAIL_EVENTS = [
  'email.queued',
  'email.sent',
  'email.deferred',
  'email.bounced',
  'email.complained',
  'email.opened',
  'link.clicked',
  'contact.unsubscribed',
] as const;
export type EmailEventType = (typeof EMAIL_EVENTS)[number];
