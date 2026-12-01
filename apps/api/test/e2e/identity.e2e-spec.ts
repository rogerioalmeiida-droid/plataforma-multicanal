import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';

process.env.SMTP_HOST ??= 'localhost';
process.env.SMTP_PORT ??= '1025';
process.env.SMTP_FROM ??= 'Teste <teste@example.com>';
process.env.JWT_ACCESS_SECRET ??= 'segredo-de-teste-com-mais-de-32-caracteres';
process.env.SIGNUP_ENABLED = 'true';

// Importado depois das variáveis de ambiente.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { AppModule } = require('../../src/app.module');

const PASSWORD = 'senha-forte-de-teste-123';

describe('Identidade, RBAC, auditoria e isolamento (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const db = new PrismaClient();

  const signup = (slug: string, email: string) =>
    http.post('/auth/signup').send({ companyName: `Empresa ${slug}`, slug, name: 'Admin', email, password: PASSWORD });
  const login = (email: string, password = PASSWORD) => http.post('/auth/login').send({ email, password });

  beforeAll(async () => {
    await db.$executeRawUnsafe(
      'TRUNCATE audit_logs, refresh_tokens, users, consents, contacts, suppressions, field_definitions, tenants CASCADE',
    );
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    http = request(app.getHttpServer()) as unknown as ReturnType<typeof request>;
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  let adminA: { accessToken: string; refreshToken: string; user: { id: string; tenantId: string } };

  it('cadastra empresa e administrador e devolve a sessão', async () => {
    const res = await signup('empresa-a', 'admin@a.com').expect(201);
    adminA = res.body;
    expect(adminA.user).toMatchObject({ email: 'admin@a.com', role: 'admin' });
    expect(adminA.refreshToken).toBeTruthy();
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');

    const me = await http.get('/auth/me').set('Authorization', `Bearer ${adminA.accessToken}`).expect(200);
    expect(me.body.role).toBe('admin');
  });

  it('recusa e-mail ou identificador repetido', async () => {
    await signup('empresa-a', 'outro@a.com').expect(409);
    await signup('empresa-z', 'admin@a.com').expect(409);
  });

  it('valida a entrada com zod', async () => {
    const res = await http.post('/auth/signup').send({ companyName: 'X', slug: 'Inválido!', email: 'x', password: 'curta' }).expect(400);
    expect(res.body.errors.map((e: { path: string }) => e.path)).toEqual(expect.arrayContaining(['slug', 'email', 'password']));
  });

  it('exige token nas rotas protegidas e deixa o health público', async () => {
    await http.get('/auth/me').expect(401);
    await http.get('/users').set('Authorization', 'Bearer token-falso').expect(401);
    await http.get('/health').expect(200);
  });

  it('login com senha errada falha e fica na auditoria', async () => {
    await login('admin@a.com', 'senha-errada-qualquer').expect(401);
    await login('naoexiste@a.com').expect(401);
    const logs = await http.get('/audit-logs').set('Authorization', `Bearer ${adminA.accessToken}`).expect(200);
    expect(logs.body.map((l: { action: string }) => l.action)).toEqual(
      expect.arrayContaining(['tenant.created', 'auth.login.failed']),
    );
  });

  it('rotaciona o refresh token e revoga a família se um token antigo for reutilizado', async () => {
    const first = (await login('admin@a.com').expect(200)).body;
    const second = (await http.post('/auth/refresh').send({ refreshToken: first.refreshToken }).expect(200)).body;
    expect(second.refreshToken).not.toBe(first.refreshToken);

    // Reuso do token já trocado: sinal de vazamento, toda a família cai.
    await http.post('/auth/refresh').send({ refreshToken: first.refreshToken }).expect(401);
    await http.post('/auth/refresh').send({ refreshToken: second.refreshToken }).expect(401);
  });

  it('logout encerra a sessão', async () => {
    const s = (await login('admin@a.com').expect(200)).body;
    await http.post('/auth/logout').send({ refreshToken: s.refreshToken }).expect(204);
    await http.post('/auth/refresh').send({ refreshToken: s.refreshToken }).expect(401);
  });

  describe('RBAC', () => {
    const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
    let leitor: string;
    let gestor: string;
    let leitorId: string;

    beforeAll(async () => {
      const created = await http
        .post('/users')
        .set(auth(adminA.accessToken))
        .send({ name: 'Leitor', email: 'leitor@a.com', role: 'leitor', password: PASSWORD })
        .expect(201);
      leitorId = created.body.id;
      await http
        .post('/users')
        .set(auth(adminA.accessToken))
        .send({ name: 'Gestor', email: 'gestor@a.com', role: 'gestor', password: PASSWORD })
        .expect(201);
      leitor = (await login('leitor@a.com').expect(200)).body.accessToken;
      gestor = (await login('gestor@a.com').expect(200)).body.accessToken;
    });

    it('leitor não lista usuários nem vê auditoria', async () => {
      await http.get('/users').set(auth(leitor)).expect(403);
      await http.get('/audit-logs').set(auth(leitor)).expect(403);
    });

    it('gestor lista usuários, mas não cria', async () => {
      const list = await http.get('/users').set(auth(gestor)).expect(200);
      expect(list.body).toHaveLength(3);
      await http
        .post('/users')
        .set(auth(gestor))
        .send({ name: 'X', email: 'x@a.com', role: 'admin', password: PASSWORD })
        .expect(403);
    });

    it('desativar um usuário corta o acesso na hora', async () => {
      await http.patch(`/users/${leitorId}`).set(auth(adminA.accessToken)).send({ status: 'disabled' }).expect(200);
      await http.get('/auth/me').set(auth(leitor)).expect(401);
      await login('leitor@a.com').expect(401);
    });

    it('não deixa a empresa sem administrador', async () => {
      const res = await http.patch(`/users/${adminA.user.id}`).set(auth(adminA.accessToken)).send({ role: 'gestor' }).expect(400);
      expect(res.body.message).toMatch(/administrador/);
    });

    it('não altera usuário de outra empresa', async () => {
      const b = (await signup('empresa-b', 'admin@b.com').expect(201)).body;
      await http.patch(`/users/${leitorId}`).set(auth(b.accessToken)).send({ status: 'active' }).expect(404);
    });
  });

  describe('isolamento e auditoria no banco', () => {
    it('conecta com um usuário que não ignora o RLS', async () => {
      const [r] = await db.$queryRawUnsafe<{ bypass: boolean }[]>(
        'SELECT (rolsuper OR rolbypassrls) AS bypass FROM pg_roles WHERE rolname = current_user',
      );
      expect(r.bypass).toBe(false);
    });

    it('cada empresa só vê a própria auditoria', async () => {
      const b = (await login('admin@b.com').expect(200)).body;
      const logsB = await http.get('/audit-logs').set('Authorization', `Bearer ${b.accessToken}`).expect(200);
      expect(logsB.body.length).toBeGreaterThan(0);
      expect(logsB.body.every((l: { tenantId: string }) => l.tenantId === b.user.tenantId)).toBe(true);
    });

    it('sem tenant definido, o RLS não devolve linhas', async () => {
      const rows = await db.$queryRawUnsafe<{ n: bigint }[]>('SELECT count(*)::bigint AS n FROM audit_logs');
      expect(Number(rows[0].n)).toBe(0);
    });

    it('não grava linha de outro tenant mesmo dentro de uma transação', async () => {
      await expect(
        db.$transaction(async (tx) => {
          await tx.$executeRawUnsafe(`SELECT set_config('app.tenant_id', '${adminA.user.tenantId}', true)`);
          await tx.$executeRawUnsafe(
            `INSERT INTO audit_logs (id, tenant_id, action, resource_type) VALUES (gen_random_uuid(), gen_random_uuid(), 'x', 'y')`,
          );
        }),
      ).rejects.toThrow(/row-level security/);
    });

    it('auditoria não aceita alteração nem exclusão', async () => {
      await expect(
        db.$transaction(async (tx) => {
          await tx.$executeRawUnsafe(`SELECT set_config('app.tenant_id', '${adminA.user.tenantId}', true)`);
          await tx.$executeRawUnsafe(`UPDATE audit_logs SET action = 'adulterado'`);
        }),
      ).rejects.toThrow(/somente inserção/);
    });
  });

  it('limita tentativas de login por IP', async () => {
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await login('admin@a.com', 'senha-errada-qualquer')).status;
    expect(last).toBe(429);
  });
});
