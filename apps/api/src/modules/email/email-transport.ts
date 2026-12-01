/**
 * Contrato de transporte de e-mail. Cada provedor (SMTP corporativo, Amazon SES,
 * SendGrid, Mailgun...) é uma implementação; o restante do sistema só conhece esta interface.
 */
export interface OutgoingEmail {
  from: string;
  to: string[];
  subject: string;
  html: string;
  /** Versão texto alternativa: obrigatória para entregabilidade. */
  text: string;
  /** URL de descadastro (RFC 2369) e suporte a one-click (RFC 8058). */
  unsubscribeUrl: string;
  unsubscribeMailto?: string;
  headers?: Record<string, string>;
  /** Identificador interno da mensagem, usado para correlacionar bounces e eventos. */
  messageRef: string;
}

export type SendResult =
  | { status: 'sent'; providerMessageId: string }
  | { status: 'deferred'; reason: string; retryable: true }
  | { status: 'rejected'; reason: string; retryable: false };

export interface EmailTransport {
  readonly id: string;
  send(email: OutgoingEmail): Promise<SendResult>;
  verify(): Promise<boolean>;
}

export const EMAIL_TRANSPORT = Symbol('EMAIL_TRANSPORT');
