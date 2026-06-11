import { getTranslations } from 'next-intl/server';
import { NotificationPreferences } from '@/components/settings/NotificationPreferences';

export const revalidate = 30;

export default async function NotificationSettingsPage() {
  const t = await getTranslations('notifications');
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('preferences')}</h1>
      <NotificationPreferences />
    </div>
  );
}
