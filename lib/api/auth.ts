import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { Profile, UserRole } from '@/types/database';

const ROLE_RANK: Record<UserRole, number> = {
  viewer: 0,
  restocker: 1,
  route_operator: 2,
  master_admin: 3,
  super_admin: 4,
};

/**
 * Session + role guard for API routes. Every internal endpoint calls this
 * before touching the DB.
 */
export async function requireRole(minRole: UserRole): Promise<
  | { ok: true; profile: Profile }
  | { ok: false; status: number; error: string }
> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, status: 401, error: 'unauthorized' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();
  if (!profile || !profile.is_active) return { ok: false, status: 401, error: 'unauthorized' };
  if (ROLE_RANK[profile.role] < ROLE_RANK[minRole]) {
    return { ok: false, status: 403, error: 'forbidden' };
  }
  return { ok: true, profile };
}
