import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_COOKIE, API_URL, REFRESH_COOKIE, accessCookie, refreshCookie, type SessionResponse } from '@/lib/session';

/**
 * Protege o painel. Sem access token válido (o cookie expira junto com o token),
 * tenta renovar com o refresh token; se não der, manda para o login.
 */
export async function middleware(req: NextRequest) {
  if (req.cookies.get(ACCESS_COOKIE)) return NextResponse.next();

  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    }).catch(() => null);

    if (res?.ok) {
      const session = (await res.json()) as SessionResponse;
      // Repassa o novo token já nesta requisição e grava os cookies na resposta.
      req.cookies.set(ACCESS_COOKIE, session.accessToken);
      const out = NextResponse.next({ request: { headers: req.headers } });
      out.cookies.set(accessCookie(session.accessToken, session.accessTokenExpiresIn));
      out.cookies.set(refreshCookie(session.refreshToken));
      return out;
    }
  }

  const login = NextResponse.redirect(new URL('/login', req.url));
  login.cookies.delete(REFRESH_COOKIE);
  return login;
}

export const config = {
  // Tudo, exceto login, rotas de autenticação e arquivos estáticos.
  matcher: ['/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)'],
};
