import { NextResponse, type NextRequest } from 'next/server';
import { API_URL, accessCookie, refreshCookie, type SessionResponse } from '@/lib/session';

/** Faz login na API e guarda os tokens em cookies httpOnly. O navegador nunca vê os tokens. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': req.headers.get('user-agent') ?? '',
    },
    body: JSON.stringify({ email: body?.email, password: body?.password }),
  });

  if (!res.ok) return NextResponse.json({ ok: false }, { status: res.status });

  const session = (await res.json()) as SessionResponse;
  const out = NextResponse.json({ ok: true });
  out.cookies.set(accessCookie(session.accessToken, session.accessTokenExpiresIn));
  out.cookies.set(refreshCookie(session.refreshToken));
  return out;
}
