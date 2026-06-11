import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';

const registerSchema = z.object({
  orgName: z.string().min(2),
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});

/** Atomic org + first master_admin creation (service role). */
export async function POST(request: Request) {
  const parsed = registerSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid input' }, { status: 422 });
  }
  const { orgName, fullName, email, password } = parsed.data;
  const supabase = createAdminClient();

  const { data: org, error: orgError } = await supabase
    .from('organizations')
    .insert({ name: orgName })
    .select()
    .single();
  if (orgError || !org) {
    return NextResponse.json({ error: 'org creation failed' }, { status: 500 });
  }

  const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (authError || !authUser.user) {
    await supabase.from('organizations').delete().eq('id', org.id);
    return NextResponse.json({ error: authError?.message ?? 'auth failed' }, { status: 400 });
  }

  const { error: profileError } = await supabase.from('profiles').insert({
    id: authUser.user.id,
    org_id: org.id,
    email,
    full_name: fullName,
    role: 'master_admin',
  });
  if (profileError) {
    await supabase.auth.admin.deleteUser(authUser.user.id);
    await supabase.from('organizations').delete().eq('id', org.id);
    return NextResponse.json({ error: 'profile creation failed' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
