import type { ReactNode } from 'react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { apiGet, type Me } from '@/lib/api';
import { Button } from '@/components/ui/button';

const NAV = [
  { href: '/', key: 'dashboard', ready: true },
  { href: '/contatos', key: 'contacts', ready: false },
  { href: '/campanhas', key: 'campaigns', ready: false },
  { href: '/automacoes', key: 'automations', ready: false },
  { href: '/whatsapp', key: 'whatsapp', ready: false },
  { href: '/usuarios', key: 'users', ready: true },
  { href: '/configuracoes', key: 'settings', ready: false },
] as const;

export default async function PainelLayout({ children }: { children: ReactNode }) {
  const me = await apiGet<Me>('/auth/me');
  const t = await getTranslations();

  return (
    <div className="flex min-h-full">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="px-5 py-5 text-sm font-semibold text-brand-600">{t('app.name')}</div>
        <nav className="flex-1 space-y-0.5 px-3" aria-label="Menu principal">
          {NAV.map((item) =>
            item.ready ? (
              <Link key={item.key} href={item.href} className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                {t(`nav.${item.key}`)}
              </Link>
            ) : (
              <span key={item.key} className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-400">
                {t(`nav.${item.key}`)}
                <span className="text-[10px] uppercase tracking-wide">{t('nav.soon')}</span>
              </span>
            ),
          )}
        </nav>
        <div className="border-t border-slate-200 p-4">
          <p className="truncate text-sm font-medium">{me.email}</p>
          <p className="mb-3 text-xs text-slate-500">{t(`roles.${me.role}`)}</p>
          <form action="/api/auth/logout" method="post">
            <Button type="submit" variant="secondary" className="h-8 w-full text-xs">
              {t('nav.logout')}
            </Button>
          </form>
        </div>
      </aside>
      <main className="flex-1 px-6 py-8 md:px-10">{children}</main>
    </div>
  );
}
