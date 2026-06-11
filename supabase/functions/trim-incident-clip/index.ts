// Supabase Edge Function: trim-incident-clip
// HTTP, called by the MQTT bridge after an anomaly. Reads the raw footage
// window from Storage, trims a 3–5s clip with FFmpeg, writes it to
// clips/{org_id}/{transaction_id}.mp4 and updates anomalies.clip_url.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface TrimRequest {
  machine_id: string;
  transaction_id: string;
  timestamp: string;
  duration_seconds: number;
}

Deno.serve(async (req) => {
  const auth = req.headers.get('Authorization');
  if (auth !== `Bearer ${Deno.env.get('CRON_SECRET')}`) {
    return new Response('unauthorized', { status: 401 });
  }

  const body = (await req.json()) as TrimRequest;
  const duration = Math.min(5, Math.max(3, body.duration_seconds));

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const { data: machine } = await supabase
    .from('machines')
    .select('org_id')
    .eq('id', body.machine_id)
    .single();
  if (!machine) return Response.json({ error: 'unknown machine' }, { status: 404 });

  // Raw footage is written by the edge device as rolling segments:
  // raw/{org_id}/{machine_id}/{yyyy-mm-dd-hh}.mp4
  const hourKey = body.timestamp.slice(0, 13).replace('T', '-');
  const rawPath = `raw/${machine.org_id}/${body.machine_id}/${hourKey}.mp4`;
  const clipPath = `clips/${machine.org_id}/${body.transaction_id}.mp4`;

  const { data: raw, error: dlError } = await supabase.storage.from('clips').download(rawPath);
  if (dlError || !raw) return Response.json({ error: 'raw footage not found' }, { status: 404 });

  const rawFile = await Deno.makeTempFile({ suffix: '.mp4' });
  const outFile = await Deno.makeTempFile({ suffix: '.mp4' });
  await Deno.writeFile(rawFile, new Uint8Array(await raw.arrayBuffer()));

  // Seek offset = seconds into the hour segment.
  const ts = new Date(body.timestamp);
  const offset = ts.getUTCMinutes() * 60 + ts.getUTCSeconds();

  const ffmpeg = new Deno.Command('ffmpeg', {
    args: [
      '-ss', String(Math.max(0, offset - 1)),
      '-i', rawFile,
      '-t', String(duration),
      '-c', 'copy',
      '-y', outFile,
    ],
  });
  const { code } = await ffmpeg.output();
  if (code !== 0) return Response.json({ error: 'ffmpeg failed' }, { status: 500 });

  const clip = await Deno.readFile(outFile);
  const { error: upError } = await supabase.storage
    .from('clips')
    .upload(clipPath, clip, { contentType: 'video/mp4', upsert: true });
  if (upError) return Response.json({ error: 'upload failed' }, { status: 500 });

  await supabase
    .from('anomalies')
    .update({ clip_url: clipPath })
    .eq('transaction_id', body.transaction_id);

  return Response.json({ ok: true, clip_url: clipPath });
});
