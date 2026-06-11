'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { RelativeTime } from '@/components/shared/RelativeTime';

interface ActivityFeedProps {
  machineId: string;
}

const EVENT_TYPES = ['restock', 'anomaly', 'pricing_change', 'planogram_edit', 'temp_alert_ack'];

/** Per-machine chronological event log, filterable by event type. */
export function ActivityFeed({ machineId }: ActivityFeedProps) {
  const t = useTranslations('machine');
  const [filter, setFilter] = useState<string>('all');

  const { data: events = [] } = useQuery({
    queryKey: ['activity-feed', machineId, filter],
    staleTime: 30_000,
    queryFn: async () => {
      const supabase = createClient();
      let query = supabase
        .from('activity_events')
        .select('*, profiles(full_name)')
        .eq('machine_id', machineId)
        .order('created_at', { ascending: false })
        .limit(30);
      if (filter !== 'all') query = query.eq('event_type', filter);
      const { data } = await query;
      return data ?? [];
    },
  });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>{t('activityFeed')}</CardTitle>
        <Select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-8 w-44 text-xs"
          aria-label={t('activityFeed')}
        >
          <option value="all">{t('allEvents')}</option>
          {EVENT_TYPES.map((ev) => (
            <option key={ev} value={ev}>
              {ev}
            </option>
          ))}
        </Select>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">—</p>
        ) : (
          <ul className="space-y-3">
            {events.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-3 text-sm">
                <div>
                  <p>{e.summary}</p>
                  <p className="text-xs text-muted-foreground">
                    {(e.profiles as { full_name: string | null } | null)?.full_name ?? 'System'}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  <RelativeTime utc={e.created_at} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
