import { SmtpTransport, classifySmtpError } from '../src/modules/email/transports/smtp.transport';
import type { OutgoingEmail } from '../src/modules/email/email-transport';

const email: OutgoingEmail = {
  from: 'Empresa <mkt@news.empresa.com.br>',
  to: ['ana@example.com'],
  subject: 'Olá',
  html: '<p>Olá</p>',
  text: 'Olá',
  unsubscribeUrl: 'https://t.empresa.com.br/u/abc',
  messageRef: 'msg-1',
};

function fakeTransporter(impl?: () => Promise<unknown>) {
  const sendMail = jest.fn(impl ?? (async () => ({ messageId: '<id@ses>' })));
  return { sendMail, verify: jest.fn(async () => true) } as any;
}

describe('SmtpTransport', () => {
  it('adiciona cabeçalhos de descadastro one-click', async () => {
    const t = fakeTransporter();
    const transport = new SmtpTransport(t, { id: 'x', maxRecipientsPerMessage: 50 });
    const res = await transport.send(email);
    expect(res).toEqual({ status: 'sent', providerMessageId: '<id@ses>' });
    const headers = t.sendMail.mock.calls[0][0].headers;
    expect(headers['List-Unsubscribe']).toBe('<https://t.empresa.com.br/u/abc>');
    expect(headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
  });

  it('recusa mensagens acima do limite de destinatários', async () => {
    const t = fakeTransporter();
    const transport = new SmtpTransport(t, { id: 'x', maxRecipientsPerMessage: 2 });
    const res = await transport.send({ ...email, to: ['a@x.com', 'b@x.com', 'c@x.com'] });
    expect(res.status).toBe('rejected');
    expect(t.sendMail).not.toHaveBeenCalled();
  });

  it('exige versão texto', async () => {
    const transport = new SmtpTransport(fakeTransporter(), { id: 'x', maxRecipientsPerMessage: 50 });
    expect((await transport.send({ ...email, text: ' ' })).status).toBe('rejected');
  });

  it('classifica 4xx como temporário e 5xx como permanente', () => {
    expect(classifySmtpError({ responseCode: 421, message: 'try later' })).toMatchObject({ status: 'deferred', retryable: true });
    expect(classifySmtpError({ responseCode: 550, message: 'no such user' })).toMatchObject({ status: 'rejected', retryable: false });
    expect(classifySmtpError({ code: 'ETIMEDOUT', message: 'timeout' })).toMatchObject({ status: 'deferred' });
  });
});
