'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Activity, AlertTriangle, PackageOpen, TrendingUp } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { formatCurrency, formatNumber } from '@/lib/utils/currency';

interface KPIBarProps {
  revenueTodayCents: number;
  currency: string;
  activeMachines: number;
  totalMachines: number;
  pendingAnomalies: number;
  lowStockCount?: number;
}

export function KPIBar({
  revenueTodayCents,
  currency,
  activeMachines,
  totalMachines,
  pendingAnomalies,
  lowStockCount = 0,
}: KPIBarProps) {
  const t = useTranslations('dashboard');
  const locale = useLocale();

  const kpis = [
    {
      label: t('revenueToday'),
      value: formatCurrency(revenueTodayCents, currency, locale),
      icon: TrendingUp,
      tone: 'text-emerald-500',
    },
    {
      label: t('activeMachines'),
      value: t('ofMachinesOnline', { online: activeMachines, total: totalMachines }),
      icon: Activity,
      tone: activeMachines === totalMachines ? 'text-emerald-500' : 'text-amber-500',
    },
    {
      label: t('pendingAnomalies'),
      value: formatNumber(pendingAnomalies, locale),
      icon: AlertTriangle,
      tone: pendingAnomalies > 0 ? 'text-amber-500' : 'text-emerald-500',
    },
    {
      label: t('lowStockAlerts'),
      value: formatNumber(lowStockCount, locale),
      icon: PackageOpen,
      tone: lowStockCount > 0 ? 'text-amber-500' : 'text-emerald-500',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {kpis.map((kpi) => (
        <Card key={kpi.label}>
          <CardContent className="flex items-center gap-3 p-4">
            <kpi.icon className={`h-8 w-8 shrink-0 ${kpi.tone}`} aria-hidden />
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">{kpi.label}</p>
              <p className="truncate text-lg font-semibold">{kpi.value}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
