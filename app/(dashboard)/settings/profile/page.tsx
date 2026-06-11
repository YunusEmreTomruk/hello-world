import { getTranslations } from 'next-intl/server';
import { ProfileSettings } from '@/components/settings/ProfileSettings';

export const revalidate = 30;

export default async function ProfilePage() {
  const t = await getTranslations('settings');
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('profileTitle')}</h1>
      <ProfileSettings />
    </div>
  );
}
