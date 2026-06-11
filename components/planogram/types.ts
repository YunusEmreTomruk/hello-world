import type { Planogram, PlanogramSlot } from '@/types/database';

export interface EditableSlot {
  shelf_index: number;
  slot_index: number;
  product_id: string | null;
  capacity: number;
  current_stock: number;
  reorder_point: number;
  y_min_px: number | null;
  y_max_px: number | null;
  x_min_px: number | null;
  x_max_px: number | null;
}

export type PlanogramWithSlots = Planogram & { planogram_slots: PlanogramSlot[] };
