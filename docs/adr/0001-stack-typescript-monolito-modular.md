# ADR 0001: TypeScript ponta a ponta em monólito modular

- **Status:** aceito (01/12/2026)

## Contexto
A plataforma precisa ser modular e evolutiva, com envio em massa, WhatsApp, automações e integrações,
começando com uma equipe pequena.

## Decisão
NestJS (monólito modular) + Next.js + PostgreSQL (Prisma) + Redis/BullMQ, em monorepo Turborepo.
API e workers compartilham o mesmo código e rodam como processos separados. Cada módulo é dono das
próprias tabelas, expõe um serviço público e publica eventos de domínio (outbox transacional).
Validação com zod como fonte única de schemas entre back e front.

## Consequências
- Uma linguagem para back, front, workers e conector WhatsApp; tipos compartilhados.
- Módulos podem ser extraídos como serviços depois, sem reescrever o core.
- Workers escalam independentemente da API.
