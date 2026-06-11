import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/api/auth';
import { mqttTopics } from '@/lib/mqtt/topics';

const commandSchema = z.object({
  command: z.enum(['sentry', 'unlock', 'planogramSync', 'einkPrices']),
  machineId: z.string().uuid(),
  orgId: z.string().uuid(),
});

/**
 * App→hardware command publisher. Publishes to the MQTT broker over its
 * HTTP API (e.g. EMQX /publish). Role-gated per command.
 */
export async function POST(request: Request) {
  const parsed = commandSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'invalid input' }, { status: 422 });
  const { command, machineId, orgId } = parsed.data;

  // Sentry requires route_operator; unlock allows restockers on site.
  const auth = await requireRole(command === 'unlock' ? 'restocker' : 'route_operator');
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (auth.profile.org_id !== orgId) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const topic = mqttTopics.commands[command](orgId, machineId);

  if (!process.env.MQTT_BROKER_URL) {
    // Dev fallback: no broker configured — acknowledge without publishing.
    return NextResponse.json({ ok: true, published: false, topic });
  }

  const res = await fetch(`${process.env.MQTT_BROKER_URL}/api/v5/publish`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(
        `${process.env.MQTT_USERNAME}:${process.env.MQTT_PASSWORD}`
      ).toString('base64')}`,
    },
    body: JSON.stringify({
      topic,
      payload: JSON.stringify({ command, issued_by: auth.profile.id, at: new Date().toISOString() }),
      qos: 1,
    }),
  });
  if (!res.ok) {
    return NextResponse.json({ error: 'broker publish failed' }, { status: 502 });
  }
  return NextResponse.json({ ok: true, published: true, topic });
}
