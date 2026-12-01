import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ACCESS_COOKIE, API_URL } from './session';

export class ApiError extends Error {
  constructor(public readonly status: number) {
    super(`API respondeu ${status}`);
  }
}

/** Chamada à API a partir de Server Components, com o access token do cookie. */
export async function apiGet<T>(path: string): Promise<T> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) redirect('/login');
  const res = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (res.status === 401) redirect('/login');
  if (!res.ok) throw new ApiError(res.status);
  return res.json() as Promise<T>;
}

export interface Me {
  id: string;
  tenantId: string;
  email: string;
  role: 'admin' | 'gestor' | 'operador' | 'leitor';
}
