import type { Transporter } from 'nodemailer';
import type { EmailTransport, OutgoingEmail, SendResult } from '../email-transport';

export interface SmtpTransportOptions {
  id: string;
  maxRecipientsPerMessage: number;
}

/**
 * Transporte SMTP genérico (SMTP corporativo, Amazon SES via SMTP, Mailpit em dev).
 * Recebe o Transporter do nodemailer pronto, o que facilita testes e pool de conexões.
 */
export class SmtpTransport implements EmailTransport {
  readonly id: string;

  constructor(
    private readonly transporter: Pick<Transporter, 'sendMail' | 'verify'>,
    private readonly options: SmtpTransportOptions,
  ) {
    this.id = options.id;
  }

  async verify(): Promise<boolean> {
    try {
      await this.transporter.verify();
      return true;
    } catch {
      return false;
    }
  }

  async send(email: OutgoingEmail): Promise<SendResult> {
    if (email.to.length === 0) {
      return { status: 'rejected', reason: 'sem destinatários', retryable: false };
    }
    if (email.to.length > this.options.maxRecipientsPerMessage) {
      return {
        status: 'rejected',
        reason: `mensagem com ${email.to.length} destinatários excede o limite de ${this.options.maxRecipientsPerMessage}`,
        retryable: false,
      };
    }
    if (!email.text.trim()) {
      return { status: 'rejected', reason: 'versão texto obrigatória', retryable: false };
    }

    const listUnsubscribe = [`<${email.unsubscribeUrl}>`];
    if (email.unsubscribeMailto) listUnsubscribe.push(`<mailto:${email.unsubscribeMailto}>`);

    try {
      const info = await this.transporter.sendMail({
        from: email.from,
        to: email.to,
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: {
          ...email.headers,
          'List-Unsubscribe': listUnsubscribe.join(', '),
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          'X-Message-Ref': email.messageRef,
        },
      });
      return { status: 'sent', providerMessageId: String(info.messageId) };
    } catch (err) {
      return classifySmtpError(err);
    }
  }
}

/** 4xx = temporário (retry com backoff); 5xx = permanente (hard bounce / supressão). */
export function classifySmtpError(err: unknown): SendResult {
  const e = err as { responseCode?: number; message?: string; code?: string };
  const reason = e?.message ?? 'erro desconhecido';
  if (typeof e?.responseCode === 'number' && e.responseCode >= 500) {
    return { status: 'rejected', reason, retryable: false };
  }
  // 4xx, timeouts e erros de conexão são tratados como temporários.
  return { status: 'deferred', reason, retryable: true };
}
