/** Nomes e opções dos cookies de sessão (httpOnly: o JavaScript do navegador não lê os tokens). */
export const ACCESS_COOKIE = 'pm_access';
export const REFRESH_COOKIE = 'pm_refresh';

export const API_URL = process.env.API_URL ?? 'http://localhost:3001';

// Em produção (HTTPS) os cookies só trafegam criptografados. COOKIE_SECURE=false libera
// o teste local por http:// (inclusive acessando pelo IP de outra máquina da rede).
const secure = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production';

export function accessCookie(token: string, maxAgeSeconds: number) {
  return { name: ACCESS_COOKIE, value: token, httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge: maxAgeSeconds };
}

export function refreshCookie(token: string) {
  return {
    name: REFRESH_COOKIE,
    value: token,
    httpOnly: true,
    secure,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 30 * 86_400,
  };
}

export interface SessionResponse {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
}
