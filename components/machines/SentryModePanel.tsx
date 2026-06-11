'use client';

import { useTranslations } from 'next-intl';
import { Camera, Video } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RBACGate } from '@/components/shared/RBACGate';
import { RelativeTime } from '@/components/shared/RelativeTime';
import { GlossaryTerm } from '@/components/shared/GlossaryTerm';
import type { SentryEvent } from '@/types/database';

interface SentryModePanelProps {
  machineId: string;
  orgId: string;
}

/** Sentry trigger button + live event feed with signed-URL clip links. */
export function SentryModePanel({ machineId, orgId }: SentryModePanelProps) {
  const t = useTranslations('machine');
  const queryClient = useQueryClient();

  const { data: events = [] } = useQuery<SentryEvent[]>({
    queryKey: ['sentry-events', machineId],
    staleTime: 30_000,
    queryFn: async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('sentry_events')
        .select('*')
        .eq('machine_id', machineId)
        .order('triggered_at', { ascending: false })
        .limit(5);
      return data ?? [];
    },
  });

  const triggerSentry = async () => {
    const res = await fetch('/api/internal/mqtt-command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: 'sentry', machineId, orgId }),
    });
    if (res.ok) {
      toast.success(t('triggerSentry'));
      queryClient.invalidateQueries({ queryKey: ['sentry-events', machineId] });
    } else {
      toast.error('Sentry command failed — the machine may be offline. Try again in a minute.');
    }
  };

  const playClip = async (clipUrl: string) => {
    // Clips live in a private bucket; fetch a 1-hour signed URL on demand.
    const supabase = createClient();
    const { data } = await supabase.storage.from('clips').createSignedUrl(clipUrl, 3600);
    if (data?.signedUrl) window.open(data.signedUrl, '_blank');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <GlossaryTerm term="sentryMode">{t('sentryFeed')}</GlossaryTerm>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <RBACGate minRole="route_operator">
          <Button variant="outline" size="sm" onClick={triggerSentry}>
            <Camera className="h-4 w-4" aria-hidden /> {t('triggerSentry')}
          </Button>
        </RBACGate>
        <RBACGate minRole="route_operator">
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('noSentryEvents')}</p>
          ) : (
            <ul className="space-y-2">
              {events.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-muted-foreground">
                    {e.trigger_type} · <RelativeTime utc={e.triggered_at} />
                  </span>
                  {e.clip_url && (
                    <Button variant="ghost" size="sm" onClick={() => playClip(e.clip_url!)}>
                      <Video className="h-4 w-4" aria-hidden />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </RBACGate>
      </CardContent>
    </Card>
  );
}
