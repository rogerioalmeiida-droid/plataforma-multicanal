import { getFormatter, getTranslations } from 'next-intl/server';
import { apiGet, ApiError } from '@/lib/api';
import { Badge, Card } from '@/components/ui/card';

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'gestor' | 'operador' | 'leitor';
  status: 'active' | 'disabled';
  lastLoginAt: string | null;
}

export default async function UsersPage() {
  const t = await getTranslations();
  const format = await getFormatter();

  let users: UserRow[] | null = null;
  try {
    users = await apiGet<UserRow[]>('/users');
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 403)) throw e;
  }

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold">{t('users.title')}</h1>
      <p className="mt-1 text-sm text-slate-500">{t('users.subtitle')}</p>

      <Card className="mt-6 overflow-x-auto p-0">
        {users === null ? (
          <p className="p-6 text-sm text-slate-600">{t('users.forbidden')}</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-6 py-3 font-medium">{t('users.name')}</th>
                <th className="px-6 py-3 font-medium">{t('users.email')}</th>
                <th className="px-6 py-3 font-medium">{t('users.role')}</th>
                <th className="px-6 py-3 font-medium">{t('users.status')}</th>
                <th className="px-6 py-3 font-medium">{t('users.lastLogin')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-6 py-3 font-medium">{u.name}</td>
                  <td className="px-6 py-3 text-slate-600">{u.email}</td>
                  <td className="px-6 py-3">{t(`roles.${u.role}`)}</td>
                  <td className="px-6 py-3">
                    <Badge className={u.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}>
                      {t(`users.${u.status}`)}
                    </Badge>
                  </td>
                  <td className="px-6 py-3 text-slate-600">
                    {u.lastLoginAt ? format.dateTime(new Date(u.lastLoginAt), { dateStyle: 'short', timeStyle: 'short' }) : t('users.never')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
