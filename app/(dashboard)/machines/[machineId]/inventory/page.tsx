import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { InventoryTable, type InventoryRow } from '@/components/inventory/InventoryTable';

export const revalidate = 30;

export default async function MachineInventoryPage({
  params,
}: {
  params: { machineId: string };
}) {
  const t = await getTranslations('machine');
  const supabase = createClient();

  const { data: machine } = await supabase
    .from('machines')
    .select('id, name')
    .eq('id', params.machineId)
    .single();
  if (!machine) notFound();

  const { data: rows } = await supabase
    .from('planogram_slots')
    .select(
      'id, capacity, current_stock, reorder_point, shelf_index, slot_index, products(id, name, sku), planograms!inner(is_active, machines!inner(id, name))'
    )
    .eq('planograms.is_active', true)
    .eq('planograms.machines.id', machine.id)
    .order('shelf_index')
    .order('slot_index');

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">
        {machine.name} — {t('inventory')}
      </h1>
      <InventoryTable rows={(rows ?? []) as unknown as InventoryRow[]} />
    </div>
  );
}
