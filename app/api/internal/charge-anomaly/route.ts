import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/api/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStripe } from '@/lib/stripe';

const chargeSchema = z.object({
  anomalyId: z.string().uuid(),
  items: z
    .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().positive() }))
    .min(1),
});

/**
 * Manual Billing Recovery: operator confirms items on a flagged transaction,
 * we charge the customer's saved payment method via Stripe and resolve the
 * anomaly. Items are recorded with detection_method=manual_override.
 */
export async function POST(request: Request) {
  const auth = await requireRole('route_operator');
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = chargeSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'invalid input' }, { status: 422 });
  const { anomalyId, items } = parsed.data;

  const supabase = createAdminClient();
  const { data: anomaly } = await supabase
    .from('anomalies')
    .select('*, transactions(id, org_id, customer_id, stripe_payment_intent_id, currency), machines!inner(org_id)')
    .eq('id', anomalyId)
    .single();
  if (!anomaly || anomaly.machines.org_id !== auth.profile.org_id) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
  if (anomaly.status !== 'pending') {
    return NextResponse.json({ ok: true, deduped: true }); // idempotent resolve
  }

  // Resolve effective prices and build the charge total.
  let totalCents = 0;
  const lines: { product_id: string; quantity: number; unit_price_cents: number }[] = [];
  for (const item of items) {
    const { data: priceCents } = await supabase.rpc('get_effective_price', {
      p_product: item.productId,
      p_machine: anomaly.machine_id,
    });
    const unit = priceCents ?? 0;
    totalCents += unit * item.quantity;
    lines.push({ product_id: item.productId, quantity: item.quantity, unit_price_cents: unit });
  }
  if (totalCents <= 0) {
    return NextResponse.json({ error: 'no price configured for selected items' }, { status: 422 });
  }

  const tx = anomaly.transactions;
  const currency = (tx?.currency ?? 'usd').toLowerCase();

  // Charge via Stripe when the original session has a payment intent with a
  // saved payment method; otherwise mark for debt collection.
  let chargedViaStripe = false;
  if (tx?.stripe_payment_intent_id && process.env.STRIPE_SECRET_KEY) {
    try {
      const stripe = getStripe();
      const original = await stripe.paymentIntents.retrieve(tx.stripe_payment_intent_id);
      if (original.customer && original.payment_method) {
        await stripe.paymentIntents.create({
          amount: totalCents,
          currency,
          customer: original.customer as string,
          payment_method: original.payment_method as string,
          off_session: true,
          confirm: true,
          metadata: { anomaly_id: anomalyId, recovered: 'true' },
        });
        chargedViaStripe = true;
      }
    } catch {
      return NextResponse.json({ error: 'stripe charge failed' }, { status: 402 });
    }
  }

  // Record items + update the transaction.
  if (tx) {
    await supabase.from('transaction_items').insert(
      lines.map((l) => ({
        transaction_id: tx.id,
        ...l,
        detection_method: 'manual_override' as const,
      }))
    );
    await supabase
      .from('transactions')
      .update({ status: 'charged_manual', total_cents: totalCents })
      .eq('id', tx.id);
  }

  await supabase
    .from('anomalies')
    .update({
      status: 'resolved_charged',
      resolved_by: auth.profile.id,
      resolved_at: new Date().toISOString(),
      resolution_note: chargedViaStripe ? 'Charged via Stripe' : 'Recorded as manual charge',
    })
    .eq('id', anomalyId);

  return NextResponse.json({ ok: true, totalCents, chargedViaStripe });
}
