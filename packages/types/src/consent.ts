import { z } from 'zod';

export const Channel = z.enum(['email', 'whatsapp']);
export type Channel = z.infer<typeof Channel>;

/** Bases legais da LGPD usadas pela plataforma (art. 7º). */
export const LegalBasis = z.enum(['consent', 'legitimate_interest']);
export type LegalBasis = z.infer<typeof LegalBasis>;

export const ConsentStatus = z.enum(['granted', 'revoked']);
export type ConsentStatus = z.infer<typeof ConsentStatus>;
