'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CHART_COLORS } from '@/lib/design-tokens';
import { formatCurrency } from '@/lib/utils/currency';
import type { AnalyticsTransaction } from '@/components/analytics/AnalyticsDashboard';

interface RevenueChartProps {
  current: AnalyticsTransaction[];
  prior: AnalyticsTransaction[];
  forecastCents: number[];
  currency: string;
  rangeDays: number;
}

/** Daily revenue area chart with prior-period comparison + dashed forecast zone. */
export function RevenueChart({
  current,
  prior,
  forecastCents,
  currency,
  rangeDays,
}: RevenueChartProps) {
  const t = useTranslations('analytics');
  const locale = useLocale();
  const [showTable, setShowTable] = useState(false);

  const data = useMemo(() => {
    const byDay = (txs: AnalyticsTransaction[]) => {
      const map = new Map<string, number>();
      for (const tx of txs) {
        const day = tx.created_at.slice(0, 10);
        map.set(day, (map.get(day) ?? 0) + tx.total_cents);
      }
      return map;
    };
    const currentByDay = byDay(current);
    const priorByDay = byDay(prior);
    const priorDays = [...priorByDay.keys()].sort();

    const days: { day: string; revenue: number | null; prior: number | null; forecast: number | null }[] = [];
    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 3600 * 1000).toISOString().slice(0, 10);
      const priorIdx = rangeDays - 1 - i;
      days.push({
        day: d.slice(5),
        revenue: (currentByDay.get(d) ?? 0) / 100,
        prior: priorDays[priorIdx] ? (priorByDay.get(priorDays[priorIdx]!) ?? 0) / 100 : null,
        forecast: null,
      });
    }
    forecastCents.forEach((cents, i) => {
      const d = new Date(Date.now() + (i + 1) * 24 * 3600 * 1000).toISOString().slice(0, 10);
      days.push({ day: d.slice(5), revenue: null, prior: null, forecast: cents / 100 });
    });
    return days;
  }, [current, prior, forecastCents, rangeDays]);

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle>
            {t('revenue')} + {t('forecast')}
          </CardTitle>
          <CardDescription>{t('forecastCaveat')}</CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setShowTable((v) => !v)}>
          {showTable ? '📈' : '📋'}
        </Button>
      </CardHeader>
      <CardContent>
        {showTable ? (
          // Accessible data-table fallback for the chart.
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="py-1 pr-4">{t('rangeToday')}</th>
                  <th className="py-1">{t('revenue')}</th>
                </tr>
              </thead>
              <tbody>
                {data
                  .filter((d) => d.revenue !== null)
                  .map((d) => (
                    <tr key={d.day} className="border-b last:border-0">
                      <td className="py-1 pr-4">{d.day}</td>
                      <td className="py-1 tabular-nums">
                        {formatCurrency(Math.round((d.revenue ?? 0) * 100), currency, locale)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} minTickGap={30} />
                <YAxis tick={{ fontSize: 11 }} />
                <ChartTooltip
                  formatter={(value: number) =>
                    formatCurrency(Math.round(value * 100), currency, locale)
                  }
                />
                <Area
                  type="monotone"
                  dataKey="prior"
                  name={t('priorPeriod')}
                  stroke={CHART_COLORS.comparison}
                  fill="none"
                  strokeDasharray="2 4"
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name={t('revenue')}
                  stroke={CHART_COLORS.primary}
                  fill={CHART_COLORS.primary}
                  fillOpacity={0.15}
                />
                <Area
                  type="monotone"
                  dataKey="forecast"
                  name={t('forecast')}
                  stroke={CHART_COLORS.forecast}
                  fill={CHART_COLORS.forecast}
                  fillOpacity={0.08}
                  strokeDasharray="6 4"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
