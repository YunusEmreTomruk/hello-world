import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/api/auth';
import { createAdminClient } from '@/lib/supabase/admin';

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(['master_admin', 'route_operator', 'restocker', 'viewer']),
});

/** Invite a teammate: sends a Supabase invite email + pre-creates the profile. */
export async function POST(request: Request) {
  const auth = await requireRole('master_admin');
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = inviteSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'invalid input' }, { status: 422 });
  const { email, role } = parsed.data;

  const supabase = createAdminClient();
  const { data: invited, error } = await supabase.auth.admin.inviteUserByEmail(email);
  if (error || !invited.user) {
    return NextResponse.json({ error: error?.message ?? 'invite failed' }, { status: 400 });
  }

  await supabase.from('profiles').insert({
    id: invited.user.id,
    org_id: auth.profile.org_id,
    email,
    role,
  });

  return NextResponse.json({ ok: true });
}
