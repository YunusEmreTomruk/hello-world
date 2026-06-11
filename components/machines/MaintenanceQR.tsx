'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import QRCode from 'qrcode';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';
import { RBACGate } from '@/components/shared/RBACGate';

interface MaintenanceQRProps {
  machineId: string;
  orgId: string;
  serial: string;
}

/**
 * QR for on-site maintenance unlock. Scan confirmation sends the MQTT unlock
 * command and opens a logged maintenance session (AI billing suspended).
 */
export function MaintenanceQR({ machineId, orgId, serial }: MaintenanceQRProps) {
  const t = useTranslations('machine');
  const { data: me } = useCurrentUser();
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [sessionOpen, setSessionOpen] = useState(false);

  useEffect(() => {
    const payload = JSON.stringify({ v: 1, kind: 'nexomat-maintenance', machineId, serial });
    QRCode.toDataURL(payload, { width: 320, margin: 2 }).then(setDataUrl);
  }, [machineId, serial]);

  const openSession = async () => {
    const res = await fetch('/api/internal/mqtt-command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: 'unlock', machineId, orgId }),
    });
    if (!res.ok) {
      toast.error('Unlock failed — the machine did not acknowledge. Check connectivity and retry.');
      return;
    }
    const supabase = createClient();
    await supabase.from('maintenance_sessions').insert({
      machine_id: machineId,
      opened_by: me?.user.id ?? null,
    });
    setSessionOpen(true);
    toast.success(t('maintenanceTitle'));
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {dataUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={dataUrl} alt={`Maintenance QR for ${serial}`} className="rounded-lg border bg-white p-2" />
      )}
      <RBACGate minRole="restocker">
        <Button onClick={openSession} disabled={sessionOpen} className="min-h-[44px] w-full">
          {t('openMaintenance')}
        </Button>
      </RBACGate>
    </div>
  );
}
