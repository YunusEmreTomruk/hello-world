'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface IncidentVideoPlayerProps {
  /** Storage path inside the private `clips` bucket. */
  clipPath: string;
  playing: boolean;
}

/**
 * 3–5s incident clip player. Clips live in a private bucket; a 1-hour signed
 * URL is fetched on open. Auto-plays, loops, with accessible native controls.
 */
export function IncidentVideoPlayer({ clipPath, playing }: IncidentVideoPlayerProps) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    supabase.storage
      .from('clips')
      .createSignedUrl(clipPath, 3600)
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err || !data) setError(true);
        else setSignedUrl(data.signedUrl);
      });
    return () => {
      cancelled = true;
    };
  }, [clipPath]);

  if (error) {
    return (
      <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-600 dark:text-amber-400">
        Clip unavailable — the recording may still be processing. Try again in a minute.
      </p>
    );
  }

  if (!signedUrl) {
    return <div className="h-48 w-full animate-pulse rounded-md bg-muted" aria-hidden />;
  }

  return (
    // eslint-disable-next-line jsx-a11y/media-has-caption
    <video
      src={signedUrl}
      controls
      loop
      autoPlay={playing}
      muted
      playsInline
      className="max-h-72 w-full rounded-md border bg-black"
    />
  );
}
