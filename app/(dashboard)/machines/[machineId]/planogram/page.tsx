import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { PlanogramEditor } from '@/components/planogram/PlanogramEditor';

export const revalidate = 30;

export default async function PlanogramPage({ params }: { params: { machineId: string } }) {
  const t = await getTranslations('planogram');
  const supabase = createClient();

  const { data: machine } = await supabase
    .from('machines')
    .select('id, org_id, name')
    .eq('id', params.machineId)
    .single();
  if (!machine) notFound();

  const [{ data: planogram }, { data: products }] = await Promise.all([
    supabase
      .from('planograms')
      .select('*, planogram_slots(*)')
      .eq('machine_id', machine.id)
      .eq('is_active', true)
      .maybeSingle(),
    supabase.from('products').select('*').order('name'),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">
        {machine.name} — {t('title')}
      </h1>
      <PlanogramEditor
        machineId={machine.id}
        orgId={machine.org_id}
        activePlanogram={planogram}
        products={products ?? []}
      />
    </div>
  );
}
