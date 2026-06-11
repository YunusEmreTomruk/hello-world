'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BarcodeScanner } from '@/components/inventory/BarcodeScanner';
import { slotLabel, type PickListItemRow, type PickListWithItems } from '@/components/inventory/PickListView';

interface RestockWizardProps {
  pickList: PickListWithItems;
  items: PickListItemRow[];
  onComplete: () => void;
  onCancel: () => void;
}

/**
 * Guided one-slot-at-a-time restock. Each step: confirm/override AI count,
 * optional barcode verification (skips logged), enter quantity loaded.
 * Completion writes the inventory_events batch, bumps slot stock and closes
 * the pick list.
 */
export function RestockWizard({ pickList, items, onComplete, onCancel }: RestockWizardProps) {
  const t = useTranslations('inventory');
  const tCommon = useTranslations('common');
  const { data: me } = useCurrentUser();
  const [step, setStep] = useState(0);
  const [loadedById, setLoadedById] = useState<Record<string, number>>({});
  const [scanMismatch, setScanMismatch] = useState<string | null>(null);
  const [scanSkipped, setScanSkipped] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  const item = items[step];
  if (!item) return null;
  const loaded = loadedById[item.id] ?? item.quantity_needed;

  const handleScan = (barcode: string) => {
    if (item.products?.barcode && barcode !== item.products.barcode) {
      setScanMismatch(barcode);
    } else {
      setScanMismatch(null);
      toast.success(item.products?.name ?? '');
    }
  };

  const next = () => {
    setScanMismatch(null);
    if (step + 1 < items.length) {
      setStep(step + 1);
    } else {
      void finish();
    }
  };

  const finish = async () => {
    setSubmitting(true);
    const supabase = createClient();
    try {
      const machineId = pickList.machine_id;
      for (const it of items) {
        const qty = loadedById[it.id] ?? it.quantity_needed;
        await supabase
          .from('pick_list_items')
          .update({ quantity_loaded: qty, is_confirmed: true })
          .eq('id', it.id);
        // slot stock = stock + loaded; events keep the append-only audit trail
        const { data: slotRows } = await supabase
          .from('pick_list_items')
          .select('slot_id, product_id')
          .eq('id', it.id)
          .single();
        if (slotRows?.slot_id) {
          const { data: slot } = await supabase
            .from('planogram_slots')
            .select('current_stock')
            .eq('id', slotRows.slot_id)
            .single();
          const after = (slot?.current_stock ?? 0) + qty;
          await supabase
            .from('planogram_slots')
            .update({ current_stock: after })
            .eq('id', slotRows.slot_id);
          await supabase.from('inventory_events').insert({
            machine_id: machineId,
            product_id: slotRows.product_id,
            slot_id: slotRows.slot_id,
            event_type: 'restock',
            quantity_delta: qty,
            quantity_after: after,
            performed_by: me?.user.id ?? null,
            notes: scanSkipped[it.id] ? 'Barcode scan skipped' : null,
          });
        }
      }
      await supabase.from('pick_lists').update({ status: 'completed' }).eq('id', pickList.id);
      if (me) {
        await supabase.from('activity_events').insert({
          org_id: me.orgId,
          machine_id: machineId,
          actor_id: me.user.id,
          event_type: 'restock',
          summary: `Restock completed (${items.length} slots)`,
        });
      }
      toast.success(t('completeRestock'));
      onComplete();
    } catch {
      toast.error('Restock save failed — your counts are kept on screen. Retry when back online.');
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <p className="text-sm text-muted-foreground">
        {step + 1} / {items.length} — {pickList.machines?.name}
      </p>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div>
            <p className="text-lg font-bold">
              {t('slot', { label: slotLabel(item) })} — {item.products?.name}
            </p>
            <p className="text-sm text-muted-foreground">
              {t('aiCount', { count: Math.max(0, item.quantity_needed) })} ·{' '}
              {t('bring', { count: item.quantity_needed })}
            </p>
          </div>

          <BarcodeScanner
            onScan={handleScan}
            onSkip={() => setScanSkipped((prev) => ({ ...prev, [item.id]: true }))}
          />
          {scanMismatch && (
            <p role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400">
              {t('barcodeMismatch', {
                scanned: scanMismatch,
                expected: item.products?.name ?? '',
              })}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="qty-loaded">{t('loaded')}</Label>
            <Input
              id="qty-loaded"
              type="number"
              min={0}
              value={loaded}
              onChange={(e) =>
                setLoadedById((prev) => ({
                  ...prev,
                  [item.id]: Number.parseInt(e.target.value, 10) || 0,
                }))
              }
              className="h-12 text-lg"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Button variant="outline" onClick={onCancel} className="min-h-[48px] flex-1">
          {tCommon('cancel')}
        </Button>
        <Button onClick={next} disabled={submitting || !!scanMismatch} className="min-h-[48px] flex-1">
          {step + 1 < items.length ? tCommon('confirm') : t('completeRestock')}
        </Button>
      </div>
    </div>
  );
}
