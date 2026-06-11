import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { MaintenanceQR } from '@/components/machines/MaintenanceQR';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const revalidate = 30;

export default async function MaintenancePage({ params }: { params: { machineId: string } }) {
  const t = await getTranslations('machine');
  const supabase = createClient();

  const { data: machine } = await supabase
    .from('machines')
    .select('id, org_id, name, serial_number')
    .eq('id', params.machineId)
    .single();
  if (!machine) notFound();

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">
        {machine.name} — {t('maintenanceTitle')}
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>{machine.serial_number}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">{t('maintenanceHint')}</p>
          <MaintenanceQR machineId={machine.id} orgId={machine.org_id} serial={machine.serial_number} />
        </CardContent>
      </Card>
    </div>
  );
}
