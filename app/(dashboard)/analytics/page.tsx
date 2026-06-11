import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { AnalyticsDashboard } from '@/components/analytics/AnalyticsDashboard';

export const revalidate = 30;

export default async function AnalyticsPage() {
  const t = await getTranslations('analytics');
  const supabase = createClient();

  const since = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();
  const [{ data: transactions }, { data: org }] = await Promise.all([
    supabase
      .from('transactions')
      .select('total_cents, currency, machine_id, created_at, machines(name)')
      .gte('created_at', since)
      .in('status', ['completed', 'charged_manual'])
      .order('created_at'),
    supabase.from('organizations').select('currency').single(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
      <AnalyticsDashboard
        transactions={transactions ?? []}
        currency={org?.currency ?? 'USD'}
      />
    </div>
  );
}
