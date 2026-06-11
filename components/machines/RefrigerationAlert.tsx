'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ThermometerSun } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';

interface RefrigerationAlertProps {
  machineId: string;
  tempCelsius: number;
  thresholdCelsius: number;
}

/** Persistent top-of-page banner on temperature breach. Acknowledgment is logged. */
export function RefrigerationAlert({
  machineId,
  tempCelsius,
  thresholdCelsius,
}: RefrigerationAlertProps) {
  const t = useTranslations('machine');
  const locale = useLocale();
  const { data: me } = useCurrentUser();
  const [acknowledged, setAcknowledged] = useState(false);

  const fmt = (v: number) =>
    `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(v)}°C`;

  const acknowledge = async () => {
    setAcknowledged(true);
    const supabase = createClient();
    if (me) {
      await supabase.from('activity_events').insert({
        org_id: me.orgId,
        machine_id: machineId,
        actor_id: me.user.id,
        event_type: 'temp_alert_ack',
        summary: `Temperature alert acknowledged at ${fmt(tempCelsius)}`,
      });
    }
  };

  if (acknowledged) return null;

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/40 bg-red-500/10 p-4"
    >
      <div className="flex items-center gap-3">
        <ThermometerSun className="h-5 w-5 shrink-0 text-red-500" aria-hidden />
        <p className="text-sm font-medium text-red-600 dark:text-red-400">
          {t('tempBreachAlert', { temp: fmt(tempCelsius), threshold: fmt(thresholdCelsius) })}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={acknowledge}>
        {t('acknowledge')}
      </Button>
    </div>
  );
}
