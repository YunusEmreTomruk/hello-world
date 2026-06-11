import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/api/auth';
import { createAdminClient } from '@/lib/supabase/admin';

const schema = z.object({ customerId: z.string().uuid() });

/** Forgive outstanding debt (master_admin only; UI requires typed confirmation). */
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

  await supabase
    .from('customers')
    .update({ outstanding_debt_cents: 0, debt_failure_count: 0, next_debt_retry_at: null })
    .eq('id', parsed.data.customerId);

  await supabase.from('activity_events').insert({
    org_id: auth.profile.org_id,
    actor_id: auth.profile.id,
    event_type: 'debt_forgiven',
    summary: `Debt forgiven (${customer.outstanding_debt_cents} cents)`,
  });

  return NextResponse.json({ ok: true });
}
