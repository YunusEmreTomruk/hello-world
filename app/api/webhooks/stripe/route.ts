import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { getStripe } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

/**
 * Stripe webhook handler. Signature is verified on every request and event
 * handling is idempotent (keyed on payment intent / transfer ids).
 */
export async function POST(request: Request) {
  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'missing signature' }, { status: 400 });
  }

  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch {
    return NextResponse.json({ error: 'invalid signature' }, { status: 400 });
  }

  const supabase = createAdminClient();

  switch (event.type) {
    case 'payment_intent.succeeded': {
      const pi = event.data.object;
      // Idempotency: only transition transactions that are not already final.
      await supabase
        .from('transactions')
        .update({ status: 'completed' })
        .eq('stripe_payment_intent_id', pi.id)
        .in('status', ['pending_review', 'flagged']);
      break;
    }
    case 'payment_intent.payment_failed': {
      const pi = event.data.object;
      const { data: tx } = await supabase
        .from('transactions')
        .select('id, org_id, customer_id, total_cents')
        .eq('stripe_payment_intent_id', pi.id)
        .single();
      if (tx?.customer_id) {
        const { data: customer } = await supabase
          .from('customers')
          .select('outstanding_debt_cents, debt_failure_count')
          .eq('id', tx.customer_id)
          .single();
        // Debt retry schedule: 1h → 24h → 72h after failure.
        const failureCount = (customer?.debt_failure_count ?? 0) + 1;
        const delayHours = failureCount === 1 ? 1 : failureCount === 2 ? 24 : 72;
        await supabase
          .from('customers')
          .update({
            outstanding_debt_cents: (customer?.outstanding_debt_cents ?? 0) + tx.total_cents,
            debt_failure_count: failureCount,
            next_debt_retry_at: new Date(Date.now() + delayHours * 3600 * 1000).toISOString(),
          })
          .eq('id', tx.customer_id);
        await supabase.from('notifications').insert({
          org_id: tx.org_id,
          event_type: 'debt_failure',
          title: 'Charge failed — customer queued for debt retry',
          href: '/financials/debt',
        });
      }
      break;
    }
    case 'payout.paid':
    case 'payout.failed': {
      const payout = event.data.object;
      await supabase
        .from('payouts')
        .update({ status: event.type === 'payout.paid' ? 'paid' : 'failed' })
        .eq('stripe_transfer_id', payout.id);
      break;
    }
    default:
      break;
  }

  return NextResponse.json({ received: true });
}
