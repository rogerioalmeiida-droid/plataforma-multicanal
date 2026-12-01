/**
 * Contrato de provedor WhatsApp.
 * - MetaCloudProvider: API oficial (padrão).
 * - QrCodeProvider: canal não oficial, opcional, desligado por padrão (feature flag),
 *   exige aceite explícito de risco pelo administrador e roda isolado em apps/wa-gateway.
 */
export type WhatsAppProviderKind = 'meta_cloud' | 'qr_code';

export interface OutgoingWhatsAppMessage {
  toE164: string;
  /** Fora da janela de 24 h, a API oficial só aceita templates aprovados. */
  template?: { name: string; language: string; variables: string[] };
  text?: string;
  media?: { type: 'image' | 'video' | 'document' | 'audio'; url: string; caption?: string };
  messageRef: string;
}

export type WhatsAppSendResult =
  | { status: 'sent'; providerMessageId: string }
  | { status: 'failed'; reason: string; retryable: boolean };

export interface WhatsAppProvider {
  readonly kind: WhatsAppProviderKind;
  send(message: OutgoingWhatsAppMessage): Promise<WhatsAppSendResult>;
  status(): Promise<'connected' | 'disconnected' | 'pending_qr' | 'banned'>;
}

export const WHATSAPP_PROVIDER = Symbol('WHATSAPP_PROVIDER');
