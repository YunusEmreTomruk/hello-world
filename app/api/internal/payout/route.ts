import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/api/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStripe } from '@/lib/stripe';

const payoutSchema = z.object({ amountCents: z.number().int().positive() });

/** Stripe Connect payout to the operator's bank (master_admin only). */
export async function POST(request: Request) {
  const auth = await requireRole('master_admin');
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = payoutSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'invalid input' }, { status: 422 });

  const supabase = createAdminClient();
  const { data: org } = await supabase
    .from('organizations')
    .select('stripe_account_id, currency')
    .eq('id', auth.profile.org_id)
    .single();
  if (!org?.stripe_account_id) {
    return NextResponse.json({ error: 'stripe account not connected' }, { status: 422 });
  }

  let transferId: string | null = null;
  try {
    const payout = await getStripe().payouts.create(
      {
        amount: parsed.data.amountCents,
        currency: org.currency.toLowerCase(),
      },
      { stripeAccount: org.stripe_account_id }
    );
    transferId = payout.id;
  } catch {
    return NextResponse.json({ error: 'stripe payout failed' }, { status: 502 });
  }

  await supabase.from('payouts').insert({
    org_id: auth.profile.org_id,
    amount_cents: parsed.data.amountCents,
    currency: org.currency,
    status: 'processing',
    stripe_transfer_id: transferId,
    initiated_by: auth.profile.id,
  });

  return NextResponse.json({ ok: true, transferId });
}
