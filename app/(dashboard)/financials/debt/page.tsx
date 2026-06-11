import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { DebtQueue } from '@/components/financials/DebtQueue';

export const revalidate = 30;

export default async function DebtPage() {
  const t = await getTranslations('financials');
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user?.id ?? '')
    .single();
  if (!profile || !['master_admin', 'super_admin'].includes(profile.role)) redirect('/');

  const [{ data: debtors }, { data: org }] = await Promise.all([
    supabase
      .from('customers')
      .select('*')
      .gt('outstanding_debt_cents', 0)
      .order('outstanding_debt_cents', { ascending: false }),
    supabase.from('organizations').select('currency').single(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('debtQueue')}</h1>
      <DebtQueue debtors={debtors ?? []} currency={org?.currency ?? 'USD'} />
    </div>
  );
}
