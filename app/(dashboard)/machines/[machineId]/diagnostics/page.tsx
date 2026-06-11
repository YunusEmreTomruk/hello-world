import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { DiagnosticsPanel } from '@/components/machines/DiagnosticsPanel';

export const revalidate = 30;

export default async function DiagnosticsPage({ params }: { params: { machineId: string } }) {
  const t = await getTranslations('machine');
  const supabase = createClient();

  const { data: machine } = await supabase
    .from('machines')
    .select('id, name')
    .eq('id', params.machineId)
    .single();
  if (!machine) notFound();

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: telemetry } = await supabase
    .from('machine_telemetry')
    .select('*')
    .eq('machine_id', machine.id)
    .gte('recorded_at', since)
    .order('recorded_at', { ascending: true });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">
        {machine.name} — {t('diagnostics')}
      </h1>
      <DiagnosticsPanel machineId={machine.id} initialTelemetry={telemetry ?? []} />
    </div>
  );
}
