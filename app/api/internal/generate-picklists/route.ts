import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/api/auth';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Manual pick list generation (master_admin). Same logic as the
 * generate-picklists Edge Function cron: quantity_needed = capacity - stock,
 * sorted in walking order.
 */
export async function POST() {
  const auth = await requireRole('master_admin');
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const supabase = createAdminClient();
  const orgId = auth.profile.org_id;

  const { data: machines } = await supabase
    .from('machines')
    .select('id')
    .eq('org_id', orgId)
    .eq('is_decommissioned', false);

  let created = 0;
  for (const machine of machines ?? []) {
    const { data: slots } = await supabase
      .from('planogram_slots')
      .select('id, product_id, capacity, current_stock, shelf_index, slot_index, planograms!inner(machine_id, is_active)')
      .eq('planograms.machine_id', machine.id)
      .eq('planograms.is_active', true)
      .order('shelf_index')
      .order('slot_index');

    const needed = (slots ?? []).filter(
      (s) => s.product_id && s.capacity - s.current_stock > 0
    );
    if (needed.length === 0) continue;

    // Skip machines that already have an open pick list.
    const { data: existing } = await supabase
      .from('pick_lists')
      .select('id')
      .eq('machine_id', machine.id)
      .in('status', ['pending', 'in_progress'])
      .maybeSingle();
    if (existing) continue;

    const { data: pickList } = await supabase
      .from('pick_lists')
      .insert({ org_id: orgId, machine_id: machine.id, status: 'pending' })
      .select()
      .single();
    if (!pickList) continue;

    await supabase.from('pick_list_items').insert(
      needed.map((s) => ({
        pick_list_id: pickList.id,
        product_id: s.product_id!,
        slot_id: s.id,
        quantity_needed: s.capacity - s.current_stock,
      }))
    );
    created++;
  }

  return NextResponse.json({ ok: true, created });
}
