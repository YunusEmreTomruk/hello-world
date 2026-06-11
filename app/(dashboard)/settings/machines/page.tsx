import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { MachineConfigPanel } from '@/components/settings/MachineConfigPanel';

export const revalidate = 30;

export default async function MachineSettingsPage() {
  const t = await getTranslations('settings');
  const supabase = createClient();
  const { data: machines } = await supabase
    .from('machines')
    .select('*')
    .eq('is_decommissioned', false)
    .order('name');

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('machines')}</h1>
      <MachineConfigPanel machines={machines ?? []} />
    </div>
  );
}
