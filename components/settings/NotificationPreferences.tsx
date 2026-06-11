'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import type { NotificationEventType } from '@/types/database';

const EVENT_TYPES: NotificationEventType[] = [
  'temp_breach',
  'machine_offline',
  'anomaly_queue_depth',
  'debt_failure',
  'low_stock',
];

type Prefs = Record<string, { inApp: boolean; email: boolean }>;

const DEFAULT_PREFS: Prefs = Object.fromEntries(
  EVENT_TYPES.map((e) => [e, { inApp: true, email: false }])
);

/** Per-event × per-channel notification toggles, stored on the profile. */
export function NotificationPreferences() {
  const t = useTranslations('notifications');
  const { data: me } = useCurrentUser();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);

  useEffect(() => {
    if (me?.user.notification_prefs && typeof me.user.notification_prefs === 'object') {
      setPrefs({ ...DEFAULT_PREFS, ...(me.user.notification_prefs as unknown as Prefs) });
    }
  }, [me]);

  const update = async (event: string, channel: 'inApp' | 'email', value: boolean) => {
    const next = { ...prefs, [event]: { ...prefs[event]!, [channel]: value } };
    setPrefs(next); // optimistic
    if (!me) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ notification_prefs: next })
      .eq('id', me.user.id);
    if (error) {
      setPrefs(prefs);
      toast.error('Preference save failed — your old settings still apply. Try again.');
    }
  };

  return (
    <Card>
      <CardContent className="divide-y p-0">
        <div className="grid grid-cols-[1fr_auto_auto] gap-4 p-4 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <span />
          <span>{t('channelInApp')}</span>
          <span>{t('channelEmail')}</span>
        </div>
        {EVENT_TYPES.map((event) => (
          <div key={event} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 p-4">
            <span className="text-sm">{t(`event_${event}`)}</span>
            <Switch
              checked={prefs[event]?.inApp ?? true}
              onCheckedChange={(v) => update(event, 'inApp', v)}
              aria-label={`${t(`event_${event}`)} — ${t('channelInApp')}`}
            />
            <Switch
              checked={prefs[event]?.email ?? false}
              onCheckedChange={(v) => update(event, 'email', v)}
              aria-label={`${t(`event_${event}`)} — ${t('channelEmail')}`}
            />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
