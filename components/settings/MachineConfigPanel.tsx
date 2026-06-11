'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { MachineStatusBadge } from '@/components/machines/MachineStatusBadge';
import { TypedConfirmDialog } from '@/components/shared/TypedConfirmDialog';
import { RBACGate } from '@/components/shared/RBACGate';
import type { Machine } from '@/types/database';

const machineSchema = z.object({
  name: z.string().min(2),
  serial_number: z.string().min(4),
  location_name: z.string().min(2),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  max_temp_celsius: z.coerce.number().min(0).max(20).default(8),
});

type MachineForm = z.infer<typeof machineSchema>;

/** Machine configuration: add, edit thresholds, decommission (typed confirm). */
export function MachineConfigPanel({ machines }: { machines: Machine[] }) {
  const t = useTranslations('settings');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const { data: me } = useCurrentUser();
  const [adding, setAdding] = useState(false);
  const [decommissioning, setDecommissioning] = useState<Machine | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MachineForm>({ resolver: zodResolver(machineSchema) });

  const addMachine = async (values: MachineForm) => {
    if (!me) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('machines')
      .insert({ ...values, org_id: me.orgId, status: 'offline' });
    if (error) {
      toast.error('Machine save failed — nothing was added. Is the serial number unique?');
      return;
    }
    setAdding(false);
    reset();
    router.refresh();
  };

  const decommission = async () => {
    if (!decommissioning) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('machines')
      .update({ is_decommissioned: true, status: 'offline' })
      .eq('id', decommissioning.id);
    if (error) {
      toast.error('Decommission failed — the machine is still active.');
      return;
    }
    toast.success(t('decommission'));
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <RBACGate minRole="master_admin">
        <Button onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" aria-hidden /> {t('addMachine')}
        </Button>
      </RBACGate>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('machineName')}</TableHead>
              <TableHead>{t('serialNumber')}</TableHead>
              <TableHead>{t('location')}</TableHead>
              <TableHead>{t('maxTemp')}</TableHead>
              <TableHead>—</TableHead>
              <TableHead className="text-right">—</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {machines.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="font-medium">{m.name}</TableCell>
                <TableCell className="font-mono text-xs">{m.serial_number}</TableCell>
                <TableCell>{m.location_name}</TableCell>
                <TableCell>{m.max_temp_celsius}°C</TableCell>
                <TableCell>
                  <MachineStatusBadge status={m.status} />
                </TableCell>
                <TableCell className="text-right">
                  <RBACGate minRole="master_admin">
                    <Button variant="ghost" size="sm" onClick={() => setDecommissioning(m)}>
                      {t('decommission')}
                    </Button>
                  </RBACGate>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={adding} onClose={() => setAdding(false)} title={t('addMachine')}>
        <form onSubmit={handleSubmit(addMachine)} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="m-name">{t('machineName')}</Label>
            <Input id="m-name" aria-invalid={!!errors.name} {...register('name')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="m-serial">{t('serialNumber')}</Label>
            <Input id="m-serial" aria-invalid={!!errors.serial_number} {...register('serial_number')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="m-location">{t('location')}</Label>
            <Input id="m-location" aria-invalid={!!errors.location_name} {...register('location_name')} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-2">
              <Label htmlFor="m-lat">Lat</Label>
              <Input id="m-lat" type="number" step="any" aria-invalid={!!errors.lat} {...register('lat')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="m-lng">Lng</Label>
              <Input id="m-lng" type="number" step="any" aria-invalid={!!errors.lng} {...register('lng')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="m-temp">{t('maxTemp')}</Label>
              <Input
                id="m-temp"
                type="number"
                step="0.5"
                defaultValue={8}
                aria-invalid={!!errors.max_temp_celsius}
                {...register('max_temp_celsius')}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAdding(false)}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {tCommon('save')}
            </Button>
          </div>
        </form>
      </Dialog>

      {decommissioning && (
        <TypedConfirmDialog
          open
          onClose={() => setDecommissioning(null)}
          onConfirm={decommission}
          title={t('decommission')}
          body={t('decommissionConfirm')}
          confirmValue={decommissioning.name}
          confirmLabel={t('decommission')}
        />
      )}
    </div>
  );
}
