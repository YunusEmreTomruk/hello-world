// Supabase Edge Function: generate-picklists
// Cron (nightly) + manual HTTP trigger. For every active planogram slot with
// quantity_needed > 0, writes a pick_list + pick_list_items in walking order.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const auth = req.headers.get('Authorization');
  if (auth !== `Bearer ${Deno.env.get('CRON_SECRET')}`) {
    return new Response('unauthorized', { status: 401 });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const { data: machines } = await supabase
    .from('machines')
    .select('id, org_id')
    .eq('is_decommissioned', false);

  let created = 0;
  for (const machine of machines ?? []) {
    const { data: slots } = await supabase
      .from('planogram_slots')
      .select(
        'id, product_id, capacity, current_stock, shelf_index, slot_index, planograms!inner(machine_id, is_active)'
      )
      .eq('planograms.machine_id', machine.id)
      .eq('planograms.is_active', true)
      .order('shelf_index')
      .order('slot_index');

    const needed = (slots ?? []).filter(
      (s: any) => s.product_id && s.capacity - s.current_stock > 0
    );
    if (needed.length === 0) continue;

    const { data: existing } = await supabase
      .from('pick_lists')
      .select('id')
      .eq('machine_id', machine.id)
      .in('status', ['pending', 'in_progress'])
      .maybeSingle();
    if (existing) continue;

    const { data: pickList } = await supabase
      .from('pick_lists')
      .insert({ org_id: machine.org_id, machine_id: machine.id, status: 'pending' })
      .select()
      .single();
    if (!pickList) continue;

    await supabase.from('pick_list_items').insert(
      needed.map((s: any) => ({
        pick_list_id: pickList.id,
        product_id: s.product_id,
        slot_id: s.id,
        quantity_needed: s.capacity - s.current_stock,
      }))
    );
    created++;
  }

  return Response.json({ ok: true, created });
});
