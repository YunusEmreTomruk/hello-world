// Supabase Edge Function: process-debt-retry
// Cron (hourly). Finds customers with outstanding debt past their retry
// timestamp and attempts a Stripe off-session charge.
// Schedule: 1h → 24h → 72h after failure; after the 3rd failure the debt is
// flagged as bad and master_admins are notified.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Stripe from 'https://esm.sh/stripe@17?target=deno';

Deno.serve(async (req) => {
  const auth = req.headers.get('Authorization');
  if (auth !== `Bearer ${Deno.env.get('CRON_SECRET')}`) {
    return new Response('unauthorized', { status: 401 });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
    apiVersion: '2024-09-30.acacia',
  });

  const { data: debtors } = await supabase
    .from('customers')
    .select('*, organizations!inner(currency)')
    .gt('outstanding_debt_cents', 0)
    .lte('next_debt_retry_at', new Date().toISOString())
    .limit(100);

  let recovered = 0;
  let failed = 0;

  for (const customer of debtors ?? []) {
    try {
      // The customer's Stripe id is derived from their most recent transaction.
      const { data: lastTx } = await supabase
        .from('transactions')
        .select('stripe_payment_intent_id')
        .eq('customer_id', customer.id)
        .not('stripe_payment_intent_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();
      if (!lastTx?.stripe_payment_intent_id) throw new Error('no payment method on file');

      const original = await stripe.paymentIntents.retrieve(lastTx.stripe_payment_intent_id);
      if (!original.customer || !original.payment_method) throw new Error('no saved card');

      await stripe.paymentIntents.create({
        amount: customer.outstanding_debt_cents,
        currency: (customer as any).organizations.currency.toLowerCase(),
        customer: original.customer as string,
        payment_method: original.payment_method as string,
        off_session: true,
        confirm: true,
        metadata: { debt_retry: 'true', customer_id: customer.id },
      });

      await supabase
        .from('customers')
        .update({ outstanding_debt_cents: 0, debt_failure_count: 0, next_debt_retry_at: null })
        .eq('id', customer.id);
      recovered++;
    } catch {
      failed++;
      const failureCount = customer.debt_failure_count + 1;
      if (failureCount >= 3) {
        // Bad debt: stop retrying, notify admins for manual review.
        await supabase
          .from('customers')
          .update({ debt_failure_count: failureCount, next_debt_retry_at: null })
          .eq('id', customer.id);
        await supabase.from('notifications').insert({
          org_id: customer.org_id,
          event_type: 'debt_failure',
          title: 'Bad debt: 3 retries failed — manual review required',
          href: '/financials/debt',
        });
      } else {
        const delayHours = failureCount === 1 ? 1 : failureCount === 2 ? 24 : 72;
        await supabase
          .from('customers')
          .update({
            debt_failure_count: failureCount,
            next_debt_retry_at: new Date(Date.now() + delayHours * 3600 * 1000).toISOString(),
          })
          .eq('id', customer.id);
      }
    }
  }

  return Response.json({ ok: true, recovered, failed });
});
