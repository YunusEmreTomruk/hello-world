'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { RestockWizard } from '@/components/inventory/RestockWizard';
import type { PickList, PickListStatus } from '@/types/database';

export interface PickListItemRow {
  id: string;
  quantity_needed: number;
  quantity_loaded: number;
  is_confirmed: boolean;
  products: { name: string; barcode: string | null } | null;
  planogram_slots: { shelf_index: number; slot_index: number } | null;
}

export type PickListWithItems = PickList & {
  machines: { name: string } | null;
  pick_list_items: PickListItemRow[];
};

export function slotLabel(item: PickListItemRow): string {
  if (!item.planogram_slots) return '—';
  return `${String.fromCharCode(65 + item.planogram_slots.shelf_index)}${item.planogram_slots.slot_index + 1}`;
}

interface PickListViewProps {
  pickList: PickListWithItems;
  onBack: () => void;
}

/**
 * Restocker-facing pick list, sorted in walking order (top-to-bottom,
 * left-to-right). Confirm-loaded checkboxes, then the on-site Restock Wizard.
 * Light theme + ≥44px touch targets for van/outdoor use.
 */
export function PickListView({ pickList, onBack }: PickListViewProps) {
  const t = useTranslations('inventory');
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>(
    Object.fromEntries(pickList.pick_list_items.map((i) => [i.id, i.is_confirmed]))
  );
  const [wizardOpen, setWizardOpen] = useState(false);
  const [status, setStatus] = useState<PickListStatus>(pickList.status);

  const items = useMemo(
    () =>
      [...pickList.pick_list_items].sort((a, b) => {
        const sa = a.planogram_slots;
        const sb = b.planogram_slots;
        if (!sa || !sb) return 0;
        return sa.shelf_index - sb.shelf_index || sa.slot_index - sb.slot_index;
      }),
    [pickList.pick_list_items]
  );

  const toggle = async (itemId: string) => {
    const next = !confirmed[itemId];
    setConfirmed((prev) => ({ ...prev, [itemId]: next })); // optimistic
    const supabase = createClient();
    await supabase.from('pick_list_items').update({ is_confirmed: next }).eq('id', itemId);
  };

  const startRestock = async () => {
    setStatus('in_progress');
    const supabase = createClient();
    await supabase.from('pick_lists').update({ status: 'in_progress' }).eq('id', pickList.id);
    setWizardOpen(true);
  };

  if (wizardOpen) {
    return (
      <RestockWizard
        pickList={pickList}
        items={items}
        onComplete={() => {
          setStatus('completed');
          setWizardOpen(false);
          onBack();
        }}
        onCancel={() => setWizardOpen(false)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Button variant="ghost" onClick={onBack} className="min-h-[44px]">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {pickList.machines?.name}
      </Button>

      <div className="space-y-2">
        {items.map((item) => (
          <Card key={item.id}>
            <CardContent className="flex items-center gap-4 p-4">
              <input
                type="checkbox"
                id={`pli-${item.id}`}
                checked={confirmed[item.id] ?? false}
                onChange={() => toggle(item.id)}
                className="h-6 w-6 accent-emerald-500"
              />
              <label htmlFor={`pli-${item.id}`} className="min-w-0 flex-1 cursor-pointer">
                <p className="font-medium">{item.products?.name}</p>
                <p className="text-sm text-muted-foreground">
                  {t('slot', { label: slotLabel(item) })} ·{' '}
                  {t('bring', { count: item.quantity_needed })}
                </p>
              </label>
            </CardContent>
          </Card>
        ))}
      </div>

      {status !== 'completed' && (
        <div className="sticky bottom-16 md:bottom-4">
          <Button onClick={startRestock} className="min-h-[48px] w-full">
            {status === 'pending' ? t('startRestock') : t('completeRestock')}
          </Button>
        </div>
      )}
    </div>
  );
}
