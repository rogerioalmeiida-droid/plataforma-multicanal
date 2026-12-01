import { defineAbilityFor } from '../src/modules/identity/abilities';

describe('permissões por papel', () => {
  it('admin pode tudo', () => {
    const a = defineAbilityFor('admin');
    expect(a.can('create', 'User')).toBe(true);
    expect(a.can('read', 'AuditLog')).toBe(true);
    expect(a.can('send', 'Campaign')).toBe(true);
  });

  it('gestor envia campanhas e vê usuários, mas não gerencia usuários nem auditoria', () => {
    const a = defineAbilityFor('gestor');
    expect(a.can('send', 'Campaign')).toBe(true);
    expect(a.can('export', 'Contact')).toBe(true);
    expect(a.can('read', 'User')).toBe(true);
    expect(a.can('create', 'User')).toBe(false);
    expect(a.can('read', 'AuditLog')).toBe(false);
  });

  it('operador edita, mas não envia, não exclui e não exporta', () => {
    const a = defineAbilityFor('operador');
    expect(a.can('update', 'Campaign')).toBe(true);
    expect(a.can('send', 'Campaign')).toBe(false);
    expect(a.can('delete', 'Contact')).toBe(false);
    expect(a.can('export', 'Contact')).toBe(false);
    expect(a.can('read', 'User')).toBe(false);
  });

  it('leitor só lê', () => {
    const a = defineAbilityFor('leitor');
    expect(a.can('read', 'Campaign')).toBe(true);
    expect(a.can('read', 'Report')).toBe(true);
    expect(a.can('update', 'Contact')).toBe(false);
    expect(a.can('read', 'User')).toBe(false);
  });
});
