# Plataforma de E-mail Marketing e Automação Multicanal

Plataforma própria, modular e evolutiva de e-mail marketing + WhatsApp + automação, com cadastros dinâmicos,
importação de planilhas, integrações via API/webhooks e foco em entregabilidade e LGPD.

- **Documento de arquitetura:** https://claude.ai/artifact/E8WtYqiq3E9BYwbnU7EtNu (C4, módulos, fluxos, modelo de dados, plano de sprints)
- **Decisões:** [`docs/adr`](docs/adr)

## Stack

TypeScript ponta a ponta · NestJS (monólito modular) · Next.js · PostgreSQL + Prisma · Redis + BullMQ ·
S3/MinIO · zod · Sentry · Turborepo + pnpm.

## Estrutura

```
apps/
  api/        NestJS: API (src/main.ts) e workers (src/worker.ts), mesmos módulos
  web/        Next.js: painel
packages/
  types/      schemas zod e tipos compartilhados entre back e front
docs/adr/     registros de decisões arquiteturais
```

Próximos: `apps/wa-gateway` (canal QR opcional, isolado), `packages/ui`, `packages/sdk`.

## Testar rapidamente

`docker compose up -d --build` e abra http://localhost:3000. Usuários de teste e roteiro em [`COMO-TESTAR.md`](COMO-TESTAR.md).

## Rodando localmente (desenvolvimento)

Requisitos: Node 22+, pnpm 10+, Docker.

```bash
cp .env.example .env          # ajuste os valores
docker compose up -d postgres redis mailpit   # só a infraestrutura
pnpm install
pnpm --filter @app/api prisma:migrate
pnpm dev
```

Para desenvolvimento, aponte o SMTP para o Mailpit (`SMTP_HOST=localhost`, `SMTP_PORT=1025`, sem usuário/senha)
e veja os e-mails em http://localhost:8025. Nada sai para a internet.

`GET /health/smtp` verifica a conexão com o provedor SMTP configurado.

## Painel web

- `API_URL` (padrão `http://localhost:3001`): endereço da API usado pelo servidor do Next.js.
- O login passa por `/api/auth/login` no próprio Next.js, que guarda os tokens em cookies **httpOnly**
  (o JavaScript do navegador nunca vê os tokens). O middleware renova a sessão com o refresh token e manda
  para `/login` quando ela acaba.
- Textos em `apps/web/messages/pt-BR.json` (next-intl); para outro idioma, crie `messages/<locale>.json`.
- Design system em `apps/web/components/ui` (Tailwind v4, tokens em `app/globals.css`).

## Autenticação e permissões

| Rota | Quem | O que faz |
| --- | --- | --- |
| `POST /auth/signup` | público, só com `SIGNUP_ENABLED=true` | cria a empresa (tenant) e o primeiro administrador |
| `POST /auth/login` | público | devolve access token (15 min) e refresh token (30 dias) |
| `POST /auth/refresh` | público | troca o refresh token por um novo par (rotação) |
| `POST /auth/logout` | público | revoga a sessão |
| `GET /auth/me` | autenticado | dados do usuário e regras de permissão para o front |
| `GET /users`, `POST /users`, `PATCH /users/:id` | admin (gestor só lista) | gestão de usuários, papéis e desativação |
| `GET /audit-logs` | admin | trilha de auditoria da empresa |

- Senhas com Argon2id (mínimo 12 caracteres); refresh tokens opacos guardados só como hash SHA-256.
- Reutilizar um refresh token já trocado revoga a sessão inteira (detecção de vazamento).
- Papéis: **admin** (tudo), **gestor** (marketing completo, envia e exporta), **operador** (cria e edita, não envia nem exporta),
  **leitor** (somente leitura). Matriz em `apps/api/src/modules/identity/abilities.ts`.
- Desativar um usuário ou trocar o papel vale na hora, sem esperar o token expirar.
- Login limitado a 10 tentativas por minuto por IP.
- Isolamento entre empresas com Row-Level Security no Postgres: sem tenant definido na transação,
  o banco não devolve nem aceita linhas (`PrismaService.withTenant`).
- `audit_logs` é append-only: UPDATE e DELETE são bloqueados por trigger.

## Provedor de envio

- **Marketing em massa:** Amazon SES via SMTP na região São Paulo (`email-smtp.sa-east-1.amazonaws.com:587`).
  A conta começa em sandbox: peça acesso de produção à AWS antes do primeiro envio real.
- **Transacional e baixo volume:** SMTP corporativo.
- Ambos implementam a interface `EmailTransport`; outros provedores entram sem mudar o core.

Limites (`SMTP_DAILY_LIMIT`, `SMTP_HOURLY_LIMIT`) e warm-up (`SMTP_WARMUP_ENABLED`) são aplicados pela fila:
o sistema nunca excede a cota do servidor; quando a janela enche, o envio é reagendado.

## Regras inegociáveis

- Envio só para contatos com opt-in (ou base legal documentada) no canal.
- Descadastro one-click em todo e-mail (`List-Unsubscribe` + `List-Unsubscribe-Post`).
- Supressão global para descadastros, hard bounces e complaints.
- Nada de listas compradas, scraping ou técnicas que violem termos de uso de provedores.

## Scripts

| Comando | O que faz |
| --- | --- |
| `pnpm dev` | API e web em modo desenvolvimento |
| `pnpm test` | testes unitários |
| `pnpm --filter @app/api test:e2e` | testes de integração contra o Postgres de `DATABASE_URL` (use um banco de teste) |
| `pnpm typecheck` | checagem de tipos |
| `pnpm build` | build de todos os pacotes |
