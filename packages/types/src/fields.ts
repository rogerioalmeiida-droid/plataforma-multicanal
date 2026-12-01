import { z } from 'zod';

/** Tipos suportados pelos campos dinâmicos de contato. */
export const FieldType = z.enum([
  'text',
  'number',
  'date',
  'select',
  'multiselect',
  'checkbox',
  'file',
  'email',
  'phone',
  'url',
]);
export type FieldType = z.infer<typeof FieldType>;

export const FieldDefinition = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{0,62}$/, 'use snake_case, começando por letra'),
  label: z.string().min(1).max(120),
  type: FieldType,
  required: z.boolean().default(false),
  options: z.array(z.string().min(1)).optional(),
  mask: z.string().optional(),
  validation: z
    .object({
      min: z.number().optional(),
      max: z.number().optional(),
      pattern: z.string().optional(),
    })
    .optional(),
});
export type FieldDefinition = z.infer<typeof FieldDefinition>;
