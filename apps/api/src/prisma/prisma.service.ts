import { Global, Injectable, Logger, Module, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

export type TenantTx = Prisma.TransactionClient;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    await this.$connect();
    await this.assertRlsEnforced();
  }

  /**
   * Superusuário e roles com BYPASSRLS ignoram o Row-Level Security, o que desligaria
   * o isolamento entre empresas sem nenhum erro visível. Em produção, a API não sobe assim.
   */
  private async assertRlsEnforced() {
    const [role] = await this.$queryRaw<{ bypass: boolean }[]>`
      SELECT (rolsuper OR rolbypassrls) AS bypass FROM pg_roles WHERE rolname = current_user`;
    if (!role?.bypass) return;
    const msg = 'O usuário do banco ignora Row-Level Security (superusuário ou BYPASSRLS). Use um usuário comum.';
    if (process.env.NODE_ENV === 'production') throw new Error(msg);
    this.logger.warn(msg);
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /**
   * Executa `fn` numa transação com o tenant definido para o Row-Level Security.
   * Todo acesso a tabelas com dados de tenant (contatos, consentimentos, auditoria...)
   * DEVE passar por aqui; fora dele, o banco não devolve nem aceita linhas.
   */
  async withTenant<T>(tenantId: string, fn: (tx: TenantTx) => Promise<T>): Promise<T> {
    return this.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
      return fn(tx);
    });
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
