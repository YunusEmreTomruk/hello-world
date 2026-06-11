import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/api/auth';

const schema = z.object({ machineIds: z.array(z.string().uuid()).min(1) });

/** Triggers the sync-eink-prices Edge Function for the selected machines. */
export async function POST(request: Request) {
  const auth = await requireRole('master_admin');
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'invalid input' }, { status: 422 });

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.CRON_SECRET) {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/sync-eink-prices`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.CRON_SECRET}`,
        },
        body: JSON.stringify({ machine_ids: parsed.data.machineIds, org_id: auth.profile.org_id }),
      }
    ).catch(() => null);
    if (res && !res.ok) {
      return NextResponse.json({ error: 'sync function failed' }, { status: 502 });
    }
  }

  return NextResponse.json({ ok: true });
}
