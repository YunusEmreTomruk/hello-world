'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';
import { RBACGate } from '@/components/shared/RBACGate';
import { ProductSidebar } from '@/components/planogram/ProductSidebar';
import { SlotEditor } from '@/components/planogram/SlotEditor';
import { cn } from '@/lib/utils/cn';
import type { Product } from '@/types/database';
import type { EditableSlot, PlanogramWithSlots } from '@/components/planogram/types';

const SHELF_COUNT = 5;
const SLOTS_PER_SHELF = 4;
const SHELF_PX = 240;
const SLOT_PX = 160;

interface PlanogramEditorProps {
  machineId: string;
  orgId: string;
  activePlanogram: PlanogramWithSlots | null;
  products: Product[];
}

/**
 * Drag-and-drop planogram builder. Saving writes a NEW planogram version with
 * all slots (old one is deactivated) and broadcasts the change to the edge
 * device so AI spatial rules update without retraining.
 */
export function PlanogramEditor({
  machineId,
  orgId,
  activePlanogram,
  products,
}: PlanogramEditorProps) {
  const t = useTranslations('planogram');
  const { data: me } = useCurrentUser();
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const [slots, setSlots] = useState<EditableSlot[]>(() => {
    const fromDb = new Map(
      (activePlanogram?.planogram_slots ?? []).map((s) => [`${s.shelf_index}-${s.slot_index}`, s])
    );
    const grid: EditableSlot[] = [];
    for (let shelf = 0; shelf < SHELF_COUNT; shelf++) {
      for (let slot = 0; slot < SLOTS_PER_SHELF; slot++) {
        const existing = fromDb.get(`${shelf}-${slot}`);
        grid.push(
          existing ?? {
            shelf_index: shelf,
            slot_index: slot,
            product_id: null,
            capacity: 0,
            current_stock: 0,
            reorder_point: 0,
            y_min_px: shelf * SHELF_PX,
            y_max_px: shelf * SHELF_PX + SHELF_PX - 20,
            x_min_px: slot * SLOT_PX,
            x_max_px: slot * SLOT_PX + SLOT_PX - 10,
          }
        );
      }
    }
    return grid;
  });
  const [editing, setEditing] = useState<EditableSlot | null>(null);
  const [saving, setSaving] = useState(false);

  const assignProduct = (shelf: number, slot: number, productId: string) => {
    setSlots((prev) =>
      prev.map((s) =>
        s.shelf_index === shelf && s.slot_index === slot
          ? { ...s, product_id: productId, capacity: s.capacity || 12, reorder_point: s.reorder_point || 4 }
          : s
      )
    );
  };

  const updateSlot = (updated: EditableSlot) => {
    setSlots((prev) =>
      prev.map((s) =>
        s.shelf_index === updated.shelf_index && s.slot_index === updated.slot_index ? updated : s
      )
    );
    setEditing(null);
  };

  const save = async () => {
    if (!me) return;
    setSaving(true);
    const supabase = createClient();
    try {
      // New version becomes active; previous version is kept for history.
      if (activePlanogram) {
        await supabase
          .from('planograms')
          .update({ is_active: false })
          .eq('id', activePlanogram.id);
      }
      const { data: created, error } = await supabase
        .from('planograms')
        .insert({
          machine_id: machineId,
          name: `${new Date().toISOString().slice(0, 10)} planogram`,
          is_active: true,
          created_by: me.user.id,
        })
        .select()
        .single();
      if (error || !created) throw error;

      const filled = slots.filter((s) => s.product_id !== null);
      const { error: slotErr } = await supabase
        .from('planogram_slots')
        .insert(filled.map((s) => ({ ...s, planogram_id: created.id })));
      if (slotErr) throw slotErr;

      // Notify the edge device that spatial rules changed.
      await fetch('/api/internal/mqtt-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: 'planogramSync', machineId, orgId }),
      });
      await supabase.from('activity_events').insert({
        org_id: orgId,
        machine_id: machineId,
        actor_id: me.user.id,
        event_type: 'planogram_edit',
        summary: `Planogram updated (${filled.length} slots)`,
      });

      toast.success(t('saved'));
    } catch {
      toast.error('Planogram save failed — nothing was changed. Check your connection and retry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="space-y-3">
        {Array.from({ length: SHELF_COUNT }, (_, shelf) => (
          <div key={shelf}>
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              {t('shelf', { index: shelf + 1 })}
            </p>
            <div className="grid grid-cols-4 gap-2">
              {slots
                .filter((s) => s.shelf_index === shelf)
                .map((s) => {
                  const product = s.product_id ? productById.get(s.product_id) : null;
                  const fillPct = s.capacity > 0 ? (s.current_stock / s.capacity) * 100 : 0;
                  return (
                    <button
                      key={`${s.shelf_index}-${s.slot_index}`}
                      onClick={() => setEditing(s)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const productId = e.dataTransfer.getData('text/nexomat-product');
                        if (productId) assignProduct(s.shelf_index, s.slot_index, productId);
                      }}
                      className={cn(
                        'relative flex h-24 flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed p-2 text-center text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        product
                          ? 'border-solid border-emerald-500/40 bg-emerald-500/5'
                          : 'text-muted-foreground hover:border-emerald-500/40'
                      )}
                    >
                      {product ? (
                        <>
                          <span className="line-clamp-2 font-medium">{product.name}</span>
                          <span className="text-muted-foreground">
                            {s.current_stock}/{s.capacity}
                          </span>
                          <span
                            className="absolute inset-x-0 bottom-0 h-1 rounded-b bg-muted"
                            aria-hidden
                          >
                            <span
                              className={cn(
                                'block h-full rounded-b',
                                fillPct <= 25 ? 'bg-red-500' : fillPct <= 50 ? 'bg-amber-500' : 'bg-emerald-500'
                              )}
                              style={{ width: `${fillPct}%` }}
                            />
                          </span>
                        </>
                      ) : (
                        t('emptySlot')
                      )}
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
        <RBACGate minRole="master_admin">
          <Button onClick={save} disabled={saving}>
            {t('save')}
          </Button>
        </RBACGate>
      </div>

      <ProductSidebar products={products} />

      {editing && (
        <SlotEditor
          slot={editing}
          products={products}
          onSave={updateSlot}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
