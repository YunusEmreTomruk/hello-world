'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { usePersistedState } from '@/lib/hooks/usePersistedState';
import { RevenueChart } from '@/components/analytics/RevenueChart';
import { SalesByMachineChart } from '@/components/analytics/SalesByMachineChart';
import { HourlyHeatmap } from '@/components/analytics/HourlyHeatmap';
import { forecastRevenue } from '@/lib/utils/forecast';

export interface AnalyticsTransaction {
  total_cents: number;
  currency: string;
  machine_id: string;
  created_at: string;
  machines: { name: string } | null;
}

const RANGES = [
  { key: 'rangeToday', days: 1 },
  { key: 'range7', days: 7 },
  { key: 'range30', days: 30 },
  { key: 'range90', days: 90 },
] as const;

export function AnalyticsDashboard({
  transactions,
  currency,
}: {
  transactions: AnalyticsTransaction[];
  currency: string;
}) {
  const t = useTranslations('analytics');
  const [rangeDays, setRangeDays] = usePersistedState('analytics-range', 30);

  const { current, prior } = useMemo(() => {
    const now = Date.now();
    const rangeMs = rangeDays * 24 * 3600 * 1000;
    return {
      current: transactions.filter((tx) => now - new Date(tx.created_at).getTime() <= rangeMs),
      prior: transactions.filter((tx) => {
        const age = now - new Date(tx.created_at).getTime();
        return age > rangeMs && age <= rangeMs * 2;
      }),
    };
  }, [transactions, rangeDays]);

  // 30-day forecast from trailing 90 days with 7-day smoothing.
  const forecast = useMemo(() => {
    const dailyTotals = new Map<string, number>();
    for (const tx of transactions) {
      const day = tx.created_at.slice(0, 10);
      dailyTotals.set(day, (dailyTotals.get(day) ?? 0) + tx.total_cents);
    }
    const series = [...dailyTotals.entries()].sort(([a], [b]) => a.localeCompare(b));
    return forecastRevenue(
      series.map(([, cents]) => cents),
      30
    );
  }, [transactions]);

  return (
    <div className="space-y-6">
      <div className="flex gap-1" role="group" aria-label={t('title')}>
        {RANGES.map((r) => (
          <Button
            key={r.key}
            variant={rangeDays === r.days ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setRangeDays(r.days)}
            aria-pressed={rangeDays === r.days}
          >
            {t(r.key)}
          </Button>
        ))}
      </div>

      <RevenueChart
        current={current}
        prior={prior}
        forecastCents={forecast}
        currency={currency}
        rangeDays={rangeDays}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <SalesByMachineChart transactions={current} currency={currency} />
        <Card>
          <CardHeader>
            <CardTitle>{t('hourlyHeatmap')}</CardTitle>
          </CardHeader>
          <CardContent>
            <HourlyHeatmap transactions={current} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
