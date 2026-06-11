'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Cpu, MemoryStick, Wifi, CreditCard } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CHART_COLORS } from '@/lib/design-tokens';
import type { MachineTelemetry } from '@/types/database';

interface DiagnosticsPanelProps {
  machineId: string;
  initialTelemetry: MachineTelemetry[];
}

/** Live telemetry gauges + 24h temperature chart; updates via Realtime. */
export function DiagnosticsPanel({ machineId, initialTelemetry }: DiagnosticsPanelProps) {
  const t = useTranslations('machine');
  const locale = useLocale();
  const [telemetry, setTelemetry] = useState(initialTelemetry);
  const latest = telemetry[telemetry.length - 1];

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`telemetry-${machineId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'machine_telemetry',
          filter: `machine_id=eq.${machineId}`,
        },
        (payload) => setTelemetry((prev) => [...prev.slice(-200), payload.new as MachineTelemetry])
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [machineId]);

  const chartData = telemetry.map((r) => ({
    time: new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(
      new Date(r.recorded_at)
    ),
    temp: r.temp_celsius,
  }));

  const gauges = [
    {
      label: t('wifiSignal'),
      icon: Wifi,
      value: latest?.wifi_rssi != null ? `${latest.wifi_rssi} dBm` : '—',
      tone:
        latest?.wifi_rssi != null && latest.wifi_rssi > -65
          ? 'text-emerald-500'
          : 'text-amber-500',
    },
    {
      label: t('posTerminal'),
      icon: CreditCard,
      value: latest?.pos_connected ? t('connected') : t('disconnected'),
      tone: latest?.pos_connected ? 'text-emerald-500' : 'text-red-500',
    },
    {
      label: t('edgeCpu'),
      icon: Cpu,
      value: latest?.edge_cpu_pct != null ? `${Math.round(latest.edge_cpu_pct)}%` : '—',
      tone:
        latest?.edge_cpu_pct != null && latest.edge_cpu_pct > 85
          ? 'text-red-500'
          : 'text-emerald-500',
    },
    {
      label: t('edgeRam'),
      icon: MemoryStick,
      value: latest?.edge_ram_pct != null ? `${Math.round(latest.edge_ram_pct)}%` : '—',
      tone:
        latest?.edge_ram_pct != null && latest.edge_ram_pct > 85
          ? 'text-red-500'
          : 'text-emerald-500',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {gauges.map((g) => (
          <Card key={g.label}>
            <CardContent className="flex items-center gap-3 p-4">
              <g.icon className={`h-7 w-7 shrink-0 ${g.tone}`} aria-hidden />
              <div>
                <p className="text-xs text-muted-foreground">{g.label}</p>
                <p className="font-semibold">{g.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('tempChart24h')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="time" tick={{ fontSize: 11 }} minTickGap={40} />
                <YAxis tick={{ fontSize: 11 }} unit="°C" domain={[0, 12]} />
                <ChartTooltip />
                <ReferenceLine y={8} stroke={CHART_COLORS.critical} strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="temp"
                  stroke={CHART_COLORS.secondary}
                  fill={CHART_COLORS.secondary}
                  fillOpacity={0.15}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
