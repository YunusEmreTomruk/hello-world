'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import type { Product } from '@/types/database';
import type { EditableSlot } from '@/components/planogram/types';

interface SlotEditorProps {
  slot: EditableSlot;
  products: Product[];
  onSave: (slot: EditableSlot) => void;
  onClose: () => void;
}

/** Per-slot editor: product, capacity, reorder point and AI pixel bounds. */
export function SlotEditor({ slot, products, onSave, onClose }: SlotEditorProps) {
  const t = useTranslations('planogram');
  const tCommon = useTranslations('common');
  const [draft, setDraft] = useState<EditableSlot>(slot);

  const num = (v: string) => (v === '' ? 0 : Number.parseInt(v, 10) || 0);
  const label = `${String.fromCharCode(65 + slot.shelf_index)}${slot.slot_index + 1}`;

  return (
    <Dialog open onClose={onClose} title={`${t('shelf', { index: slot.shelf_index + 1 })} · ${label}`}>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="slot-product">{t('emptySlot')}</Label>
          <Select
            id="slot-product"
            value={draft.product_id ?? ''}
            onChange={(e) => setDraft({ ...draft, product_id: e.target.value || null })}
          >
            <option value="">—</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="slot-capacity">{t('capacity')}</Label>
            <Input
              id="slot-capacity"
              type="number"
              min={0}
              value={draft.capacity}
              onChange={(e) => setDraft({ ...draft, capacity: num(e.target.value) })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="slot-reorder">{t('reorderPoint')}</Label>
            <Input
              id="slot-reorder"
              type="number"
              min={0}
              value={draft.reorder_point}
              onChange={(e) => setDraft({ ...draft, reorder_point: num(e.target.value) })}
            />
          </div>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{t('detectionZone')}</legend>
          <div className="grid grid-cols-4 gap-2">
            {(['y_min_px', 'y_max_px', 'x_min_px', 'x_max_px'] as const).map((key) => (
              <div key={key} className="space-y-1">
                <Label htmlFor={`slot-${key}`} className="text-xs text-muted-foreground">
                  {key.replace('_px', '')}
                </Label>
                <Input
                  id={`slot-${key}`}
                  type="number"
                  value={draft[key] ?? 0}
                  onChange={(e) => setDraft({ ...draft, [key]: num(e.target.value) })}
                />
              </div>
            ))}
          </div>
          {/* Visual preview of the AI detection zone relative to the cabinet camera frame */}
          <div className="relative h-32 w-full overflow-hidden rounded-md border bg-muted/40" aria-hidden>
            <div
              className="absolute border-2 border-emerald-500/70 bg-emerald-500/10"
              style={{
                top: `${((draft.y_min_px ?? 0) / 1200) * 100}%`,
                height: `${(((draft.y_max_px ?? 0) - (draft.y_min_px ?? 0)) / 1200) * 100}%`,
                left: `${((draft.x_min_px ?? 0) / 640) * 100}%`,
                width: `${(((draft.x_max_px ?? 0) - (draft.x_min_px ?? 0)) / 640) * 100}%`,
              }}
            />
          </div>
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {tCommon('cancel')}
          </Button>
          <Button onClick={() => onSave(draft)}>{tCommon('save')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
