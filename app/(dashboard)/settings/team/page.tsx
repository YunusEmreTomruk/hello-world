import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { TeamPanel } from '@/components/settings/TeamPanel';

export const revalidate = 30;

export default async function TeamPage() {
  const t = await getTranslations('team');
  const supabase = createClient();
  const { data: members } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at');

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
      <TeamPanel members={members ?? []} />
    </div>
  );
}
