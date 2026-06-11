'use client';

import { useMemo } from 'react';
import { Tooltip } from '@/components/ui/tooltip';
import type { AnalyticsTransaction } from '@/components/analytics/AnalyticsDashboard';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Day × hour transaction volume heatmap to surface peak times. */
export function HourlyHeatmap({ transactions }: { transactions: AnalyticsTransaction[] }) {
  const { grid, max } = useMemo(() => {
    const g: number[][] = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
    for (const tx of transactions) {
      const d = new Date(tx.created_at);
      const day = (d.getUTCDay() + 6) % 7; // Monday-first
      g[day]![d.getUTCHours()]! += 1;
    }
    return { grid: g, max: Math.max(1, ...g.flat()) };
  }, [transactions]);

  return (
    <div className="space-y-1 overflow-x-auto">
      {grid.map((row, day) => (
        <div key={day} className="flex items-center gap-1">
          <span className="w-8 shrink-0 text-xs text-muted-foreground">{DAYS[day]}</span>
          {row.map((count, hour) => (
            <Tooltip key={hour} content={`${DAYS[day]} ${hour}:00 — ${count}`}>
              <span
                className="block h-4 w-3 rounded-sm bg-emerald-500"
                style={{ opacity: count === 0 ? 0.08 : 0.2 + (count / max) * 0.8 }}
                aria-label={`${DAYS[day]} ${hour}:00 — ${count}`}
              />
            </Tooltip>
          ))}
        </div>
      ))}
    </div>
  );
}
