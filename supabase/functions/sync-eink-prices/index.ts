// Supabase Edge Function: sync-eink-prices
// HTTP, called when pricing changes. Resolves each machine's effective prices
// and publishes them to the e-ink display command topic via the MQTT broker
// HTTP API. The display-manufacturer SDK specifics live behind this function.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const auth = req.headers.get('Authorization');
  if (auth !== `Bearer ${Deno.env.get('CRON_SECRET')}`) {
    return new Response('unauthorized', { status: 401 });
  }

  const { machine_ids, org_id } = (await req.json()) as {
    machine_ids: string[];
    org_id: string;
  };

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  let synced = 0;
  for (const machineId of machine_ids) {
    // Products on the machine's active planogram with their effective prices.
    const { data: slots } = await supabase
      .from('planogram_slots')
      .select('product_id, shelf_index, slot_index, planograms!inner(machine_id, is_active)')
      .eq('planograms.machine_id', machineId)
      .eq('planograms.is_active', true)
      .not('product_id', 'is', null);

    const prices: Record<string, number> = {};
    for (const slot of slots ?? []) {
      const { data: cents } = await supabase.rpc('get_effective_price', {
        p_product: (slot as any).product_id,
        p_machine: machineId,
      });
      if (cents != null) prices[(slot as any).product_id] = cents;
    }

    const brokerUrl = Deno.env.get('MQTT_BROKER_URL');
    if (brokerUrl) {
      await fetch(`${brokerUrl}/api/v5/publish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${btoa(
            `${Deno.env.get('MQTT_USERNAME')}:${Deno.env.get('MQTT_PASSWORD')}`
          )}`,
        },
        body: JSON.stringify({
          topic: `nexomat/${org_id}/${machineId}/commands/eink`,
          payload: JSON.stringify({ prices, synced_at: new Date().toISOString() }),
          qos: 1,
        }),
      }).catch(() => undefined);
    }
    synced++;
  }

  return Response.json({ ok: true, synced });
});
