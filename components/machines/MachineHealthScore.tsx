'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Tooltip } from '@/components/ui/tooltip';
import { GlossaryTerm } from '@/components/shared/GlossaryTerm';
import { computeHealthScore, healthBand } from '@/lib/utils/health-score';
import { STATUS_TONES } from '@/lib/design-tokens';
import { cn } from '@/lib/utils/cn';

interface MachineHealthScoreProps {
  machineId: string;
  compact?: boolean;
}

/** 0–100 composite health ring with a component breakdown tooltip. */
export function MachineHealthScore({ machineId, compact = false }: MachineHealthScoreProps) {
  const t = useTranslations('dashboard');

  const { data } = useQuery({
    queryKey: ['health-score', machineId],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const supabase = createClient();
      const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();

      const [telemetry, txCount, anomalyCount, confidences] = await Promise.all([
        supabase
          .from('machine_telemetry')
          .select('temp_celsius, recorded_at')
          .eq('machine_id', machineId)
          .gte('recorded_at', since)
          .limit(1000),
        supabase
          .from('transactions')
          .select('id', { count: 'exact', head: true })
          .eq('machine_id', machineId)
          .gte('created_at', since),
        supabase
          .from('anomalies')
          .select('id', { count: 'exact', head: true })
          .eq('machine_id', machineId)
          .gte('created_at', since),
        supabase
          .from('transaction_items')
          .select('fused_confidence, transactions!inner(machine_id)')
          .eq('transactions.machine_id', machineId)
          .not('fused_confidence', 'is', null)
          .limit(500),
      ]);

      const temps = (telemetry.data ?? [])
        .map((r) => r.temp_celsius)
        .filter((v): v is number => v !== null);
      const stable = temps.filter((v) => v >= 0 && v <= 8).length;
      const tempStabilityPct = temps.length ? stable / temps.length : 1;

      const tx = txCount.count ?? 0;
      const anomalyRate = tx > 0 ? Math.min(1, (anomalyCount.count ?? 0) / tx) : 0;

      const conf = (confidences.data ?? [])
        .map((r) => r.fused_confidence)
        .filter((v): v is number => v !== null);
      const avgFusedConfidence = conf.length
        ? conf.reduce((a, b) => a + b, 0) / conf.length
        : 1;

      // Uptime proxy: share of expected telemetry heartbeats actually received.
      const uptimePct = telemetry.data?.length ? Math.min(1, telemetry.data.length / 48) : 0;

      return computeHealthScore({ uptimePct, anomalyRate, tempStabilityPct, avgFusedConfidence });
    },
  });

  if (!data) return <span className="text-xs text-muted-foreground">…</span>;

  const band = healthBand(data.score);
  const tone = STATUS_TONES[band];
  const breakdown = `Uptime ${data.components.uptime}/35 · Anomalies ${data.components.anomalies}/30 · Temp ${data.components.temperature}/20 · Confidence ${data.components.confidence}/15`;

  const ring = (
    <Tooltip content={breakdown}>
      <span
        className={cn(
          'inline-flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-bold',
          tone.text,
          tone.border
        )}
        aria-label={`${t('healthScore')}: ${data.score}`}
      >
        {data.score}
      </span>
    </Tooltip>
  );

  if (compact) return ring;

  return (
    <div className="flex items-center gap-2">
      {ring}
      <GlossaryTerm term="healthScore">
        <span className="text-sm text-muted-foreground">{t('healthScore')}</span>
      </GlossaryTerm>
    </div>
  );
}
