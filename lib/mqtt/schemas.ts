import { z } from 'zod';

/** Zod schemas validating every MQTT payload before it touches the DB. */

export const telemetryPayloadSchema = z.object({
  machine_id: z.string().uuid(),
  recorded_at: z.string().datetime(),
  temp_celsius: z.number().min(-30).max(60).nullable(),
  door_status: z.enum(['open', 'closed']).nullable(),
  wifi_rssi: z.number().int().min(-120).max(0).nullable(),
  pos_connected: z.boolean().nullable(),
  edge_cpu_pct: z.number().min(0).max(100).nullable(),
  edge_ram_pct: z.number().min(0).max(100).nullable(),
});

export const transactionPayloadSchema = z.object({
  machine_id: z.string().uuid(),
  customer_card_hash: z.string().min(8),
  stripe_payment_intent_id: z.string().startsWith('pi_').optional(),
  opened_at: z.string().datetime(),
  closed_at: z.string().datetime(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        quantity: z.number().int().positive(),
        unit_price_cents: z.number().int().nonnegative(),
        yolo_confidence: z.number().min(0).max(1),
        spatial_confidence: z.number().min(0).max(1),
      })
    )
    .min(0),
});

export const anomalyPayloadSchema = z.object({
  machine_id: z.string().uuid(),
  transaction_id: z.string().uuid().optional(),
  type: z.enum(['low_confidence', 'planogram_mismatch', 'weight_discrepancy', 'no_item_detected']),
  description: z.string().max(2000).optional(),
  raw_footage_path: z.string().optional(),
  timestamp: z.string().datetime(),
});

export const sentryPayloadSchema = z.object({
  machine_id: z.string().uuid(),
  trigger_type: z.enum(['motion', 'manual', 'door_tamper']),
  triggered_at: z.string().datetime(),
  clip_path: z.string().optional(),
});

export type TelemetryPayload = z.infer<typeof telemetryPayloadSchema>;
export type TransactionPayload = z.infer<typeof transactionPayloadSchema>;
export type AnomalyPayload = z.infer<typeof anomalyPayloadSchema>;
export type SentryPayload = z.infer<typeof sentryPayloadSchema>;
