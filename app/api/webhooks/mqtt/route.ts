import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  anomalyPayloadSchema,
  sentryPayloadSchema,
  telemetryPayloadSchema,
  transactionPayloadSchema,
} from '@/lib/mqtt/schemas';
import { fuseConfidence, chargeDecision } from '@/lib/utils/confidence';

export const runtime = 'nodejs';

/**
 * MQTT→HTTP bridge endpoint. The broker bridge POSTs hardware events here.
 * Authenticated with a shared secret; every payload is Zod-validated before
 * any DB write (service role bypasses RLS, so validation is the gate).
 */
export async function POST(request: Request) {
  if (request.headers.get('x-bridge-secret') !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { topic, payload } = (await request.json()) as { topic: string; payload: unknown };
  const supabase = createAdminClient();

  if (topic.endsWith('/telemetry')) {
    const parsed = telemetryPayloadSchema.safeParse(payload);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
    const d = parsed.data;
    await supabase.from('machine_telemetry').insert(d);
    await supabase
      .from('machines')
      .update({ last_heartbeat_at: d.recorded_at, status: 'online' })
      .eq('id', d.machine_id);
    return NextResponse.json({ ok: true });
  }

  if (topic.endsWith('/transaction')) {
    const parsed = transactionPayloadSchema.safeParse(payload);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
    const d = parsed.data;

    const { data: machine } = await supabase
      .from('machines')
      .select('org_id')
      .eq('id', d.machine_id)
      .single();
    if (!machine) return NextResponse.json({ error: 'unknown machine' }, { status: 404 });

    // Idempotency: skip if this payment intent was already recorded.
    if (d.stripe_payment_intent_id) {
      const { data: existing } = await supabase
        .from('transactions')
        .select('id')
        .eq('stripe_payment_intent_id', d.stripe_payment_intent_id)
        .maybeSingle();
      if (existing) return NextResponse.json({ ok: true, deduped: true });
    }

    const items = d.items.map((item) => {
      const fused = fuseConfidence(item.yolo_confidence, item.spatial_confidence);
      return { ...item, fused_confidence: fused, decision: chargeDecision(fused) };
    });
    const worstDecision = items.some((i) => i.decision === 'hold_charge')
      ? 'hold_charge'
      : items.some((i) => i.decision === 'flag_for_review')
        ? 'flag_for_review'
        : 'auto_charge';
    const total = items.reduce((s, i) => s + i.unit_price_cents * i.quantity, 0);

    const { data: tx } = await supabase
      .from('transactions')
      .insert({
        org_id: machine.org_id,
        machine_id: d.machine_id,
        customer_card_hash: d.customer_card_hash,
        stripe_payment_intent_id: d.stripe_payment_intent_id ?? null,
        status: worstDecision === 'auto_charge' ? 'completed' : 'flagged',
        total_cents: total,
        opened_at: d.opened_at,
        closed_at: d.closed_at,
      })
      .select()
      .single();
    if (!tx) return NextResponse.json({ error: 'insert failed' }, { status: 500 });

    await supabase.from('transaction_items').insert(
      items.map((i) => ({
        transaction_id: tx.id,
        product_id: i.product_id,
        quantity: i.quantity,
        unit_price_cents: i.unit_price_cents,
        yolo_confidence: i.yolo_confidence,
        spatial_confidence: i.spatial_confidence,
        fused_confidence: i.fused_confidence,
        detection_method: 'auto' as const,
      }))
    );

    if (worstDecision !== 'auto_charge') {
      await supabase.from('anomalies').insert({
        transaction_id: tx.id,
        machine_id: d.machine_id,
        type: 'low_confidence',
        description:
          worstDecision === 'hold_charge'
            ? 'Charge held: fused confidence below 0.50.'
            : 'Flagged: fused confidence between 0.50 and 0.74.',
      });
    }
    return NextResponse.json({ ok: true });
  }

  if (topic.endsWith('/anomaly')) {
    const parsed = anomalyPayloadSchema.safeParse(payload);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
    const d = parsed.data;
    await supabase.from('anomalies').insert({
      machine_id: d.machine_id,
      transaction_id: d.transaction_id ?? null,
      type: d.type,
      description: d.description ?? null,
    });
    return NextResponse.json({ ok: true });
  }

  if (topic.endsWith('/sentry')) {
    const parsed = sentryPayloadSchema.safeParse(payload);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
    const d = parsed.data;
    await supabase.from('sentry_events').insert({
      machine_id: d.machine_id,
      trigger_type: d.trigger_type,
      triggered_at: d.triggered_at,
      clip_url: d.clip_path ?? null,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'unknown topic' }, { status: 400 });
}
