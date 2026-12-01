# ADR 0004: Autenticação, RBAC e isolamento por tenant

- **Status:** aceito (01/12/2026)

## Decisão
- **Senhas:** Argon2id (OWASP: 19 MiB, 2 iterações), mínimo de 12 caracteres, comparação em tempo constante
  mesmo para e-mail inexistente.
- **Sessão:** access token JWT HS256 de 15 min + refresh token opaco de 30 dias, rotativo, guardado como SHA-256.
  Reuso de token já trocado revoga toda a família. Logout revoga a família.
- **Autorização:** CASL com quatro papéis (admin, gestor, operador, leitor). Papel e status são lidos do banco a cada
  requisição, para que desativação e troca de papel valham imediatamente.
- **Multi-tenant:** `tenant_id` em todas as tabelas de dados e Row-Level Security com `FORCE`, ativado por transação via
  `set_config('app.tenant_id', ...)`. A tabela `users` fica fora do RLS porque o login busca por e-mail (único global);
  nela o filtro por tenant é feito na aplicação e coberto por teste.
- **Auditoria:** `audit_logs` append-only (trigger), gravada na mesma transação da mudança, sem dados sensíveis.

## Consequências
- Uma consulta extra por requisição autenticada (busca do usuário); aceitável e cacheável no Redis se necessário.
- Clientes web devem guardar o refresh token em cookie httpOnly (via rota do Next.js), nunca em localStorage.
- Em produção, a aplicação deve conectar com um usuário sem `BYPASSRLS` nem superusuário.
