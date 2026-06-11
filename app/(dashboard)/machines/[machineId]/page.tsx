import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MachineStatusBadge } from '@/components/machines/MachineStatusBadge';
import { MachineHealthScore } from '@/components/machines/MachineHealthScore';
import { RefrigerationAlert } from '@/components/machines/RefrigerationAlert';
import { SentryModePanel } from '@/components/machines/SentryModePanel';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { RelativeTime } from '@/components/shared/RelativeTime';
import { TransactionStatusBadge } from '@/components/transactions/TransactionStatusBadge';
import { FormattedMoney } from '@/components/shared/FormattedMoney';

export const revalidate = 30;

export default async function MachineDetailPage({
  params,
}: {
  params: { machineId: string };
}) {
  const t = await getTranslations('machine');
  const supabase = createClient();

  const { data: machine } = await supabase
    .from('machines')
    .select('*')
    .eq('id', params.machineId)
    .single();
  if (!machine) notFound();

  const [latestTelemetry, slots, recentTx] = await Promise.all([
    supabase
      .from('machine_telemetry')
      .select('*')
      .eq('machine_id', machine.id)
      .order('recorded_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('planogram_slots')
      .select('capacity, current_stock, planograms!inner(machine_id, is_active)')
      .eq('planograms.machine_id', machine.id)
      .eq('planograms.is_active', true),
    supabase
      .from('transactions')
      .select('*')
      .eq('machine_id', machine.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const totalCapacity = (slots.data ?? []).reduce((s, r) => s + r.capacity, 0);
  const totalStock = (slots.data ?? []).reduce((s, r) => s + r.current_stock, 0);
  const fillPct = totalCapacity > 0 ? Math.round((totalStock / totalCapacity) * 100) : 0;
  const currentTemp = latestTelemetry.data?.temp_celsius ?? null;

  return (
    <div className="space-y-6">
      {currentTemp !== null && currentTemp > machine.max_temp_celsius && (
        <RefrigerationAlert
          machineId={machine.id}
          tempCelsius={currentTemp}
          thresholdCelsius={machine.max_temp_celsius}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{machine.name}</h1>
          <p className="text-sm text-muted-foreground">
            {machine.location_name} · {machine.serial_number}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <MachineStatusBadge status={machine.status} />
          <MachineHealthScore machineId={machine.id} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link href={`/machines/${machine.id}/maintenance`} className="rounded-md border px-3 py-2 hover:bg-accent">
          {t('openMaintenance')}
        </Link>
        <Link href={`/machines/${machine.id}/planogram`} className="rounded-md border px-3 py-2 hover:bg-accent">
          {t('viewPlanogram')}
        </Link>
        <Link href={`/machines/${machine.id}/diagnostics`} className="rounded-md border px-3 py-2 hover:bg-accent">
          {t('diagnostics')}
        </Link>
        <Link href={`/machines/${machine.id}/inventory`} className="rounded-md border px-3 py-2 hover:bg-accent">
          {t('inventory')}
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>{t('temperature')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p
              className={`text-3xl font-bold ${
                currentTemp === null
                  ? 'text-muted-foreground'
                  : currentTemp > machine.max_temp_celsius
                    ? 'text-red-500'
                    : currentTemp > machine.max_temp_celsius - 2
                      ? 'text-amber-500'
                      : 'text-emerald-500'
              }`}
            >
              {currentTemp === null ? '—' : `${currentTemp.toFixed(1)}°C`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('lastHeartbeat', { default: 'Last heartbeat' })}{' '}
              {machine.last_heartbeat_at ? <RelativeTime utc={machine.last_heartbeat_at} /> : '—'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('stockLevel')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{fillPct}%</p>
            <div
              className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={fillPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`h-full ${fillPct < 25 ? 'bg-red-500' : fillPct < 50 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                style={{ width: `${fillPct}%` }}
              />
            </div>
          </CardContent>
        </Card>
        <SentryModePanel machineId={machine.id} orgId={machine.org_id} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('recentTransactions')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(recentTx.data ?? []).map((tx) => (
              <div key={tx.id} className="flex items-center justify-between gap-2 border-b pb-2 text-sm last:border-0">
                <RelativeTime utc={tx.created_at} />
                <FormattedMoney cents={tx.total_cents} currency={tx.currency} />
                <TransactionStatusBadge status={tx.status} />
              </div>
            ))}
            {(recentTx.data ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </CardContent>
        </Card>
        <ActivityFeed machineId={machine.id} />
      </div>
    </div>
  );
}
