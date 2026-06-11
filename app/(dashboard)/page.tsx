import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { FleetOverview } from '@/components/dashboard/FleetOverview';

export const revalidate = 30;

export default async function DashboardPage() {
  const t = await getTranslations('dashboard');
  const supabase = createClient();

  const startOfDayUtc = new Date();
  startOfDayUtc.setUTCHours(0, 0, 0, 0);

  const [machines, anomalies, revenueRows, org] = await Promise.all([
    supabase
      .from('machines')
      .select('*')
      .eq('is_decommissioned', false)
      .order('name'),
    supabase
      .from('anomalies')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    supabase
      .from('transactions')
      .select('total_cents')
      .gte('created_at', startOfDayUtc.toISOString())
      .in('status', ['completed', 'charged_manual']),
    supabase.from('organizations').select('*').single(),
  ]);

  const revenueTodayCents = (revenueRows.data ?? []).reduce((sum, r) => sum + r.total_cents, 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
      <FleetOverview
        initialMachines={machines.data ?? []}
        pendingAnomalies={anomalies.count ?? 0}
        revenueTodayCents={revenueTodayCents}
        currency={org.data?.currency ?? 'USD'}
      />
    </div>
  );
}
