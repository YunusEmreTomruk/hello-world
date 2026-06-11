'use client';

import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CHART_COLORS } from '@/lib/design-tokens';
import { formatCurrency } from '@/lib/utils/currency';
import type { AnalyticsTransaction } from '@/components/analytics/AnalyticsDashboard';

export function SalesByMachineChart({
  transactions,
  currency,
}: {
  transactions: AnalyticsTransaction[];
  currency: string;
}) {
  const t = useTranslations('analytics');
  const locale = useLocale();

  const data = useMemo(() => {
    const byMachine = new Map<string, number>();
    for (const tx of transactions) {
      const name = tx.machines?.name ?? tx.machine_id.slice(0, 8);
      byMachine.set(name, (byMachine.get(name) ?? 0) + tx.total_cents);
    }
    return [...byMachine.entries()]
      .map(([name, cents]) => ({ name, revenue: cents / 100 }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [transactions]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('salesByMachine')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={140} />
              <ChartTooltip
                formatter={(value: number) =>
                  formatCurrency(Math.round(value * 100), currency, locale)
                }
              />
              <Bar dataKey="revenue" fill={CHART_COLORS.secondary} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
