import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { PickListHub } from '@/components/inventory/PickListHub';

export const revalidate = 30;

export default async function PickListsPage() {
  const t = await getTranslations('inventory');
  const supabase = createClient();

  const { data: pickLists } = await supabase
    .from('pick_lists')
    .select('*, machines(name), pick_list_items(id, quantity_needed, quantity_loaded, is_confirmed, products(name, barcode), planogram_slots:slot_id(shelf_index, slot_index))')
    .order('generated_at', { ascending: false })
    .limit(50);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('pickListsTitle')}</h1>
      <PickListHub pickLists={pickLists ?? []} />
    </div>
  );
}
