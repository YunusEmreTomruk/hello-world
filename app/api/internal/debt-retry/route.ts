import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/api/auth';
import { createAdminClient } from '@/lib/supabase/admin';

const schema = z.object({ customerId: z.string().uuid() });

/**
 * Manual "Retry Now" trigger for an indebted customer. Delegates to the same
 * logic as the hourly process-debt-retry Edge Function by resetting the next
 * retry timestamp to now.
 */
export async function POST(request: Request) {
  const auth = await requireRole('master_admin');
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'invalid input' }, { status: 422 });

  const supabase = createAdminClient();
  const { data: customer } = await supabase
    .from('customers')
    .select('org_id, outstanding_debt_cents')
    .eq('id', parsed.data.customerId)
    .single();
  if (!customer || customer.org_id !== auth.profile.org_id) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
  if (customer.outstanding_debt_cents <= 0) {
    return NextResponse.json({ ok: true, deduped: true });
  }

  await supabase
    .from('customers')
    .update({ next_debt_retry_at: new Date().toISOString() })
    .eq('id', parsed.data.customerId);

  // Kick the Edge Function so the retry happens immediately, not next cron tick.
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.CRON_SECRET) {
    await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/process-debt-retry`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
      }
    ).catch(() => undefined);
  }

  return NextResponse.json({ ok: true });
}
