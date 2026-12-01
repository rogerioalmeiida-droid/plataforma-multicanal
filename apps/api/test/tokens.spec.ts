import { AccessTokenSigner, hashRefreshToken, newRefreshToken } from '../src/modules/identity/tokens';
import { hashPassword, verifyPassword } from '../src/modules/identity/password';

describe('tokens', () => {
  const signer = new AccessTokenSigner('s'.repeat(32), 900);

  it('assina e valida o access token', async () => {
    const token = await signer.sign({ sub: 'u1', tid: 't1', role: 'gestor' });
    await expect(signer.verify(token)).resolves.toEqual({ sub: 'u1', tid: 't1', role: 'gestor' });
  });

  it('recusa token assinado com outro segredo', async () => {
    const other = new AccessTokenSigner('o'.repeat(32), 900);
    const token = await other.sign({ sub: 'u1', tid: 't1', role: 'admin' });
    await expect(signer.verify(token)).rejects.toThrow();
  });

  it('gera refresh tokens únicos e guarda só o hash', () => {
    const a = newRefreshToken();
    const b = newRefreshToken();
    expect(a.raw).not.toBe(b.raw);
    expect(a.hash).toBe(hashRefreshToken(a.raw));
    expect(a.hash).not.toContain(a.raw);
  });
});

describe('senhas (Argon2id)', () => {
  it('confere a senha certa e recusa a errada', async () => {
    const h = await hashPassword('uma senha bem longa');
    expect(h.startsWith('$argon2id$')).toBe(true);
    await expect(verifyPassword(h, 'uma senha bem longa')).resolves.toBe(true);
    await expect(verifyPassword(h, 'outra senha qualquer')).resolves.toBe(false);
    await expect(verifyPassword('lixo', 'x')).resolves.toBe(false);
  });
});
