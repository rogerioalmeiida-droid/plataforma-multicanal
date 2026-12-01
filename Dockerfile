# Imagem única do monorepo com dois alvos: api e web.
FROM node:22-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @app/api exec prisma generate
# Endereço da API visto pelo servidor do painel (rede interna do Docker).
ARG API_URL=http://api:3001
ENV API_URL=$API_URL
RUN pnpm build

FROM build AS api
ENV NODE_ENV=development
EXPOSE 3001
# Aplica as migrações, cria os usuários de teste (se SEED_DEMO=true) e sobe a API.
CMD ["sh", "-c", "cd apps/api && ./node_modules/.bin/prisma migrate deploy && if [ \"$SEED_DEMO\" = \"true\" ]; then node dist/seed.js; fi && node dist/main.js"]

FROM build AS web
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "cd apps/web && ./node_modules/.bin/next start -p 3000"]
