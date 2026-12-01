import { SetMetadata } from '@nestjs/common';
import type { Action, Subject } from './abilities';

export const IS_PUBLIC = 'isPublic';
/** Rota sem autenticação (login, cadastro, health). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const REQUIRED_ABILITY = 'requiredAbility';
/** Exige a permissão `action` sobre `subject` (ver abilities.ts). */
export const Can = (action: Action, subject: Subject) => SetMetadata(REQUIRED_ABILITY, { action, subject });
