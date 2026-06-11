import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { InventoryTable } from '@/components/inventory/InventoryTable';

export const revalidate = 30;

export default async function InventoryPage() {
  const t = await getTranslations('inventory');
  const supabase = createClient();

  const { data: rows } = await supabase
    .from('planogram_slots')
    .select(
      'id, capacity, current_stock, reorder_point, shelf_index, slot_index, products(id, name, sku), planograms!inner(is_active, machines!inner(id, name))'
    )
    .eq('planograms.is_active', true)
    .order('shelf_index')
    .order('slot_index');

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
      <InventoryTable rows={rows ?? []} />
    </div>
  );
}
