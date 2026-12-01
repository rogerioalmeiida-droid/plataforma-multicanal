import { z } from 'zod';

const email = z.string().trim().toLowerCase().email().max(254);
// Mínimo de 12 caracteres (NIST 800-63B: tamanho importa mais que regras de composição).
const password = z.string().min(12, 'a senha precisa ter pelo menos 12 caracteres').max(128);

export const SignupSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/, 'use letras minúsculas, números e hífen'),
  name: z.string().trim().min(2).max(120),
  email,
  password,
});
export type SignupDto = z.infer<typeof SignupSchema>;

export const LoginSchema = z.object({ email, password: z.string().min(1).max(128) });
export type LoginDto = z.infer<typeof LoginSchema>;

export const RefreshSchema = z.object({ refreshToken: z.string().min(20).max(200) });
export type RefreshDto = z.infer<typeof RefreshSchema>;

const role = z.enum(['admin', 'gestor', 'operador', 'leitor']);

export const CreateUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email,
  role,
  password,
});
export type CreateUserDto = z.infer<typeof CreateUserSchema>;

export const UpdateUserSchema = z
  .object({ role: role.optional(), status: z.enum(['active', 'disabled']).optional() })
  .refine((v) => v.role !== undefined || v.status !== undefined, 'informe role ou status');
export type UpdateUserDto = z.infer<typeof UpdateUserSchema>;
