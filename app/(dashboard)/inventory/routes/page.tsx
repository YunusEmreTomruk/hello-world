import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { RoutePlanner } from '@/components/inventory/RoutePlanner';

export const revalidate = 30;

export default async function RoutesPage() {
  const t = await getTranslations('routes');
  const supabase = createClient();

  const [{ data: routes }, { data: machines }, { data: restockers }] = await Promise.all([
    supabase.from('routes').select('*, profiles(full_name)').order('created_at', { ascending: false }),
    supabase
      .from('machines')
      .select('id, name, location_name, lat, lng')
      .eq('is_decommissioned', false)
      .order('name'),
    supabase.from('profiles').select('id, full_name').in('role', ['restocker', 'route_operator']),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
      <RoutePlanner
        routes={routes ?? []}
        machines={machines ?? []}
        restockers={restockers ?? []}
      />
    </div>
  );
}
