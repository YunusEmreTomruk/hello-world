'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Navigation, Thermometer } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { MachineStatusBadge } from '@/components/machines/MachineStatusBadge';
import { MachineHealthScore } from '@/components/machines/MachineHealthScore';
import { RelativeTime } from '@/components/shared/RelativeTime';
import { navigateUrl } from '@/lib/utils/navigate';
import type { Machine } from '@/types/database';

export function MachineGrid({ machines }: { machines: Machine[] }) {
  const t = useTranslations('dashboard');

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {machines.map((m) => (
        <Card key={m.id}>
          <CardContent className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  href={`/machines/${m.id}`}
                  className="font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {m.name}
                </Link>
                <p className="truncate text-xs text-muted-foreground">{m.location_name}</p>
              </div>
              <MachineStatusBadge status={m.status} />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1 text-muted-foreground">
                <Thermometer className="h-3.5 w-3.5" aria-hidden />
                {t('lastHeartbeat')}:{' '}
                {m.last_heartbeat_at ? <RelativeTime utc={m.last_heartbeat_at} /> : '—'}
              </span>
              <MachineHealthScore machineId={m.id} compact />
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Link href={`/machines/${m.id}`} className="text-primary hover:underline">
                {t('viewDetails')}
              </Link>
              {m.lat !== null && m.lng !== null && (
                <a
                  href={navigateUrl(m.lat, m.lng)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-primary hover:underline"
                >
                  <Navigation className="h-3.5 w-3.5" aria-hidden /> {t('navigate')}
                </a>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
