# ADR 0003: WhatsApp por abstração de provedor, API oficial como padrão

- **Status:** aceito (01/12/2026)

## Contexto
Bibliotecas de conexão por QR-Code (Baileys, whatsapp-web.js) são não oficiais e violam os Termos de Serviço
do WhatsApp, com risco de banimento do número.

## Decisão
Interface `WhatsAppProvider` com `MetaCloudProvider` (padrão) e `QrCodeProvider` (opcional, desligado por
feature flag, com selo de risco e aceite explícito do administrador, rodando isolado em `apps/wa-gateway`).
Sem técnicas de evasão de detecção. Fluxo guiado de migração do QR para a API oficial quando o volume crescer.

## Consequências
- O core não depende de provedor; troca sem retrabalho.
- Envios em massa só pela API oficial, com templates aprovados fora da janela de 24 h.
