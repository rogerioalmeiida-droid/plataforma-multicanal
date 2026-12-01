import { AbilityBuilder, createMongoAbility, type MongoAbility } from '@casl/ability';
import type { Role } from '@prisma/client';

export type Action = 'manage' | 'create' | 'read' | 'update' | 'delete' | 'send' | 'export';
export type Subject =
  | 'all'
  | 'User'
  | 'AuditLog'
  | 'Tenant'
  | 'SendingProvider'
  | 'Contact'
  | 'Import'
  | 'Segment'
  | 'Template'
  | 'Campaign'
  | 'Flow'
  | 'WhatsApp'
  | 'Report';

export type AppAbility = MongoAbility<[Action, Subject]>;

/** Recursos de marketing do dia a dia (cadastros, campanhas, fluxos). */
const MARKETING: Subject[] = ['Contact', 'Import', 'Segment', 'Template', 'Campaign', 'Flow', 'WhatsApp'];

/**
 * Matriz de permissões por papel:
 * - admin: tudo (inclui usuários, provedores de envio, auditoria e tenant).
 * - gestor: todo o marketing, incluindo enviar campanhas e exportar dados; vê usuários e relatórios.
 * - operador: cria e edita marketing, mas não envia campanhas, não exclui nem exporta dados.
 * - leitor: somente leitura de marketing e relatórios.
 */
export function defineAbilityFor(role: Role): AppAbility {
  const { can, cannot, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

  switch (role) {
    case 'admin':
      can('manage', 'all');
      break;
    case 'gestor':
      can('manage', MARKETING);
      can('read', ['User', 'Report', 'SendingProvider']);
      break;
    case 'operador':
      can(['create', 'read', 'update'], MARKETING);
      can('read', 'Report');
      cannot('send', 'Campaign');
      break;
    case 'leitor':
      can('read', [...MARKETING, 'Report']);
      break;
  }
  return build();
}
