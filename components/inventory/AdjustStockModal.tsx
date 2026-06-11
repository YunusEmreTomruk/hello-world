'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { InventoryRow } from '@/components/inventory/InventoryTable';

const adjustSchema = z.object({
  reason: z.enum(['damaged', 'opened', 'promotional', 'count_correction']),
  delta: z.coerce.number().int().refine((v) => v !== 0),
  notes: z.string().min(3),
});

type AdjustForm = z.infer<typeof adjustSchema>;

interface AdjustStockModalProps {
  slot: InventoryRow;
  onClose: () => void;
  onApplied: (slotId: string, newStock: number) => void;
}

/**
 * Manual stock adjustment. Optimistic UI with an 8-second Undo toast
 * (tier-1 reversible action). Every change writes an append-only
 * inventory_events row for the audit trail.
 */
export function AdjustStockModal({ slot, onClose, onApplied }: AdjustStockModalProps) {
  const t = useTranslations('inventory');
  const tCommon = useTranslations('common');
  const { data: me } = useCurrentUser();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AdjustForm>({
    resolver: zodResolver(adjustSchema),
    defaultValues: { reason: 'count_correction', delta: 0, notes: '' },
  });

  const applyDelta = async (delta: number, reason: string, notes: string) => {
    const supabase = createClient();
    const newStock = Math.max(0, slot.current_stock + delta);
    const eventType = reason === 'damaged' ? 'damaged' : reason === 'promotional' ? 'promotional' : 'adjustment';

    const { error } = await supabase
      .from('planogram_slots')
      .update({ current_stock: newStock })
      .eq('id', slot.id);
    if (error) throw error;

    await supabase.from('inventory_events').insert({
      machine_id: slot.planograms.machines.id,
      product_id: slot.products?.id ?? null,
      slot_id: slot.id,
      event_type: eventType,
      quantity_delta: delta,
      quantity_after: newStock,
      performed_by: me?.user.id ?? null,
      notes,
    });
    return newStock;
  };

  const onSubmit = async (values: AdjustForm) => {
    const newStock = Math.max(0, slot.current_stock + values.delta);
    onApplied(slot.id, newStock); // optimistic
    onClose();

    try {
      await applyDelta(values.delta, values.reason, values.notes);
      toast.success(t('adjustmentSaved'), {
        duration: 8000,
        action: {
          label: t('undo'),
          onClick: () => {
            // Undo = compensating adjustment; the audit trail keeps both rows.
            onApplied(slot.id, slot.current_stock);
            void applyDelta(-values.delta, 'count_correction', `Undo: ${values.notes}`);
          },
        },
      });
    } catch {
      onApplied(slot.id, slot.current_stock); // roll back optimistic state
      toast.error(
        'Stock adjustment failed — nothing was saved. Check your connection and try again.'
      );
    }
  };

  return (
    <Dialog open onClose={onClose} title={`${t('adjustStock')} — ${slot.products?.name ?? ''}`}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="adjust-reason">{t('reason')}</Label>
          <Select id="adjust-reason" {...register('reason')}>
            <option value="damaged">{t('reasonDamaged')}</option>
            <option value="opened">{t('reasonOpened')}</option>
            <option value="promotional">{t('reasonPromotional')}</option>
            <option value="count_correction">{t('reasonCount')}</option>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="adjust-delta">{t('quantityDelta')}</Label>
          <Input
            id="adjust-delta"
            type="number"
            aria-invalid={!!errors.delta}
            {...register('delta')}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="adjust-notes">{t('notes')}</Label>
          <Textarea id="adjust-notes" aria-invalid={!!errors.notes} {...register('notes')} />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {t('saveAdjustment')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
