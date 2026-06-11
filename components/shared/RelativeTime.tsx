'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Tooltip } from '@/components/ui/tooltip';
import { formatDateTime, formatRelativeTime } from '@/lib/utils/datetime';

interface RelativeTimeProps {
  utc: string;
  timezone?: string;
}

/** Relative display ("2 min ago") with absolute time in a hover/focus tooltip. */
export function RelativeTime({ utc, timezone = 'UTC' }: RelativeTimeProps) {
  const locale = useLocale();
  const [, tick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(interval);
  }, []);

  return (
    <Tooltip content={formatDateTime(utc, timezone, locale)}>
      <time dateTime={utc} suppressHydrationWarning className="whitespace-nowrap">
        {formatRelativeTime(utc, locale)}
      </time>
    </Tooltip>
  );
}
