import { PrismaClient, type Role } from '@prisma/client';
import { hashPassword } from './modules/identity/password';

/**
 * Cria uma empresa de demonstração com um usuário por papel, para testes iniciais.
 * Idempotente: não duplica nada se rodar de novo. Recusa rodar em produção.
 */
const DEMO_USERS: { email: string; name: string; role: Role }[] = [
  { email: 'admin@demo.local', name: 'Admin Demo', role: 'admin' },
  { email: 'gestor@demo.local', name: 'Gestor Demo', role: 'gestor' },
  { email: 'operador@demo.local', name: 'Operador Demo', role: 'operador' },
  { email: 'leitor@demo.local', name: 'Leitor Demo', role: 'leitor' },
];

export async function seedDemo(prisma: PrismaClient, password: string) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed de demonstração não roda com NODE_ENV=production.');
  }
  if (password.length < 12) throw new Error('SEED_PASSWORD precisa ter pelo menos 12 caracteres.');

  const tenant =
    (await prisma.tenant.findUnique({ where: { slug: 'demo' } })) ??
    (await prisma.tenant.create({ data: { name: 'Empresa Demo', slug: 'demo' } }));

  const passwordHash = await hashPassword(password);
  const created: string[] = [];
  for (const u of DEMO_USERS) {
    if (await prisma.user.findUnique({ where: { email: u.email } })) continue;
    await prisma.user.create({ data: { ...u, tenantId: tenant.id, passwordHash } });
    created.push(u.email);
  }
  return { tenantId: tenant.id, created };
}

if (require.main === module) {
  const prisma = new PrismaClient();
  const password = process.env.SEED_PASSWORD ?? 'Teste-Plataforma-2026';
  seedDemo(prisma, password)
    .then(({ created }) => {
      console.log(created.length ? `Usuários de demonstração criados: ${created.join(', ')}` : 'Usuários de demonstração já existiam.');
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
