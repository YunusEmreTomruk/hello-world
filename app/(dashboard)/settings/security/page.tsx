import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { BlacklistPanel } from '@/components/security/BlacklistPanel';

export const revalidate = 30;

export default async function SecurityPage() {
  const t = await getTranslations('security');
  const supabase = createClient();

  const [{ data: blacklisted }, { data: org }] = await Promise.all([
    supabase
      .from('customers')
      .select('*, profiles:blacklisted_by(full_name)')
      .eq('is_blacklisted', true)
      .order('blacklisted_at', { ascending: false }),
    supabase.from('organizations').select('currency').single(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
      <BlacklistPanel
        blacklisted={blacklisted ?? []}
        currency={org?.currency ?? 'USD'}
      />
    </div>
  );
}
