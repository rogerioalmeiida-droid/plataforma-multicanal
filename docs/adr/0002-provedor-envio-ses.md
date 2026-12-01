# ADR 0002: Amazon SES como provedor de envio em massa; SMTP corporativo para transacional

- **Status:** aceito (01/12/2026)

## Contexto
Servidores SMTP corporativos (Microsoft 365, Google Workspace) têm cotas diárias baixas e não são feitos
para marketing em massa; usá-los para isso arrisca bloqueio da conta e a reputação do domínio principal.

## Decisão
- Campanhas: Amazon SES via SMTP, região sa-east-1, em subdomínio dedicado (ex.: `news.empresa.com.br`)
  com DKIM, MAIL FROM customizado e DMARC.
- Transacional e prospecção de baixo volume: SMTP corporativo.
- Tudo atrás da interface `EmailTransport`; fallback opcional (SendGrid, Mailgun, Brevo).
- Configuração por `.env` validada com zod; limites padrão conservadores (500/dia, 50/hora, warm-up ligado).

## Consequências
- Menor custo por e-mail entre provedores dedicados e dados no Brasil.
- Exige pedido de saída do sandbox do SES e configuração de DNS antes do primeiro envio real.
- Bounces e complaints chegam por SNS e alimentam a supressão automática.
