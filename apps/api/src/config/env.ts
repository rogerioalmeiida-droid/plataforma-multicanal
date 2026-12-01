import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

/**
 * Configuração validada na inicialização. Valores padrão são seguros/conservadores;
 * a aplicação não sobe se algo obrigatório estiver faltando ou inválido.
 */
export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().int().positive().default(3001),
    DATABASE_URL: z.string().url(),
    REDIS_URL: z.string().url().default('redis://localhost:6379'),
    /** Atrás de proxy/load balancer, informe quantos saltos confiar para obter o IP real (auditoria e rate limit). */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),

    JWT_ACCESS_SECRET: z.string().min(32, 'use um segredo aleatório de pelo menos 32 caracteres'),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    /** Permite criar novas empresas por POST /auth/signup. Desligado por padrão. */
    SIGNUP_ENABLED: bool.default('false'),

    SMTP_HOST: z.string().min(1),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: bool.default('false'),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_FROM: z.string().min(3),
    SMTP_DAILY_LIMIT: z.coerce.number().int().positive().default(500),
    SMTP_HOURLY_LIMIT: z.coerce.number().int().positive().default(50),
    SMTP_MAX_RECIPIENTS_PER_MSG: z.coerce.number().int().positive().max(500).default(50),
    SMTP_WARMUP_ENABLED: bool.default('true'),
  })
  .superRefine((env, ctx) => {
    if (env.SMTP_PORT === 465 && !env.SMTP_SECURE) {
      ctx.addIssue({ code: 'custom', path: ['SMTP_SECURE'], message: 'porta 465 exige SMTP_SECURE=true (TLS implícito)' });
    }
    if (env.SMTP_HOURLY_LIMIT > env.SMTP_DAILY_LIMIT) {
      ctx.addIssue({ code: 'custom', path: ['SMTP_HOURLY_LIMIT'], message: 'limite por hora não pode ser maior que o diário' });
    }
    if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASS)) {
      ctx.addIssue({ code: 'custom', path: ['SMTP_PASS'], message: 'informe SMTP_USER e SMTP_PASS juntos (ou nenhum, para relay sem autenticação)' });
    }
    if (env.NODE_ENV === 'production' && !env.SMTP_SECURE && env.SMTP_PORT !== 587) {
      ctx.addIssue({ code: 'custom', path: ['SMTP_PORT'], message: 'em produção use 587 (STARTTLS) ou 465 (TLS)' });
    }
  });

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Configuração inválida:\n${issues}`);
  }
  return parsed.data;
}

export const ENV = Symbol('ENV');
