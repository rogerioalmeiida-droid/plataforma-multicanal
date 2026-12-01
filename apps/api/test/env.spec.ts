import { loadEnv } from '../src/config/env';

const base = {
  DATABASE_URL: 'postgresql://app:app@localhost:5432/plataforma',
  SMTP_HOST: 'smtp.suaempresa.com.br',
  SMTP_FROM: 'Empresa <mkt@news.empresa.com.br>',
  SMTP_USER: 'u',
  SMTP_PASS: 'p',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
};

describe('loadEnv', () => {
  it('aplica os padrões seguros', () => {
    const env = loadEnv(base);
    expect(env.SMTP_PORT).toBe(587);
    expect(env.SMTP_SECURE).toBe(false);
    expect(env.SMTP_DAILY_LIMIT).toBe(500);
    expect(env.SMTP_HOURLY_LIMIT).toBe(50);
    expect(env.SMTP_MAX_RECIPIENTS_PER_MSG).toBe(50);
    expect(env.SMTP_WARMUP_ENABLED).toBe(true);
  });

  it('rejeita porta 465 sem TLS', () => {
    expect(() => loadEnv({ ...base, SMTP_PORT: '465', SMTP_SECURE: 'false' })).toThrow(/465/);
  });

  it('rejeita limite por hora maior que o diário', () => {
    expect(() => loadEnv({ ...base, SMTP_DAILY_LIMIT: '100', SMTP_HOURLY_LIMIT: '200' })).toThrow(/hora/);
  });

  it('exige usuário e senha juntos', () => {
    expect(() => loadEnv({ ...base, SMTP_PASS: undefined })).toThrow(/SMTP_PASS/);
  });

  it('exige segredo JWT forte e deixa o cadastro público desligado', () => {
    expect(() => loadEnv({ ...base, JWT_ACCESS_SECRET: 'curto' })).toThrow(/JWT_ACCESS_SECRET/);
    expect(loadEnv(base).SIGNUP_ENABLED).toBe(false);
  });

  it('falha sem host SMTP', () => {
    expect(() => loadEnv({ ...base, SMTP_HOST: undefined })).toThrow(/SMTP_HOST/);
  });
});
