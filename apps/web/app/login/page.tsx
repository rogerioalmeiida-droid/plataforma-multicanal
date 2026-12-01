import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { LoginForm } from './login-form';

export default async function LoginPage() {
  const t = await getTranslations();
  return (
    <main className="flex min-h-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <p className="mb-6 text-center text-sm font-semibold text-brand-600">{t('app.name')}</p>
        <Card>
          <h1 className="text-xl font-semibold">{t('login.title')}</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">{t('login.subtitle')}</p>
          <LoginForm />
        </Card>
      </div>
    </main>
  );
}
