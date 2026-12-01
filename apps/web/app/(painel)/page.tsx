import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';

const KPIS = ['sent', 'delivered', 'opened', 'clicked', 'bounces', 'conversations'] as const;
const STEPS = ['step1', 'step2', 'step3', 'step4'] as const;

export default async function DashboardPage() {
  const t = await getTranslations('dashboard');
  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p className="mt-1 text-sm text-slate-500">{t('subtitle')}</p>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
        {KPIS.map((k) => (
          <Card key={k} className="p-5">
            <p className="text-sm text-slate-500">{t(k)}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-300">—</p>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <h2 className="font-semibold">{t('onboardingTitle')}</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
          {STEPS.map((s) => (
            <li key={s}>{t(s)}</li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
