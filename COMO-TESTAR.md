# Como testar a plataforma

Guia para subir a plataforma no seu computador e fazer os primeiros testes. Leva cerca de 10 minutos na primeira vez
(download das imagens e build); depois sobe em segundos.

## 1. Pré-requisitos

- **Docker Desktop** (Windows ou Mac) ou Docker Engine (Linux): https://www.docker.com/products/docker-desktop/
- **Git**, para baixar o código.

## 2. Subir

```bash
git clone https://github.com/rogerioalmeiida-droid/plataforma-multicanal.git
cd plataforma-multicanal
docker compose up -d --build
```

Quando terminar, abra **http://localhost:3000**.

## 3. Usuários de teste

A primeira subida cria a **Empresa Demo** com um usuário para cada papel. Senha de todos: `Teste-Plataforma-2026`

| E-mail | Papel | O que pode fazer |
| --- | --- | --- |
| `admin@demo.local` | Administrador | tudo, inclusive usuários e auditoria |
| `gestor@demo.local` | Gestor | marketing completo (enviar, exportar); vê usuários |
| `operador@demo.local` | Operador | cria e edita; não envia nem exporta |
| `leitor@demo.local` | Leitor | somente leitura |

Para usar outra senha: `SEED_PASSWORD="sua-senha-com-12+" docker compose up -d --build` (vale só na primeira subida).

## 4. O que testar nesta versão (sprint 1)

1. **Login e logout** com cada usuário. Senha errada mostra erro; após 10 tentativas erradas por minuto, o login bloqueia por 1 minuto.
2. **Menu e papéis:** o rodapé do menu mostra o usuário e o papel. Em **Usuários**, o admin e o gestor veem a lista; o operador e o leitor veem um aviso de permissão.
3. **Sessão:** feche e reabra o navegador; a sessão continua (renovada automaticamente por até 30 dias). **Sair** encerra a sessão.
4. **API direta** (opcional, para quem integra sistemas): http://localhost:3001/health

```bash
# login
curl -s -X POST http://localhost:3001/auth/login -H "Content-Type: application/json" \
  -d '{"email":"admin@demo.local","password":"Teste-Plataforma-2026"}'
# use o accessToken devolvido:
curl -s http://localhost:3001/audit-logs -H "Authorization: Bearer <accessToken>"
```

5. **Criar usuário pela API** (a tela de cadastro de usuários entra no próximo sprint):

```bash
curl -s -X POST http://localhost:3001/users -H "Authorization: Bearer <accessToken>" -H "Content-Type: application/json" \
  -d '{"name":"Maria","email":"maria@demo.local","role":"operador","password":"senha-da-maria-123"}'
```

Contatos, campanhas, automações e WhatsApp aparecem no menu como "em breve": entram nos sprints 2 a 6.

## 5. Parar, reiniciar e zerar

```bash
docker compose stop            # para, mantendo os dados
docker compose up -d           # sobe de novo
docker compose down -v         # apaga tudo (banco inclusive) para começar do zero
```

## Avisos

- Este ambiente é **só para teste local**: o segredo de sessão e as senhas são de demonstração e os cookies não exigem HTTPS.
  Não exponha estas portas na internet.
- Nenhum e-mail sai para a internet: o SMTP aponta para o Mailpit, que captura as mensagens em http://localhost:8025.
