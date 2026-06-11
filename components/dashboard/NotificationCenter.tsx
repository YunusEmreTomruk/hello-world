'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Bell, BellOff } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { RelativeTime } from '@/components/shared/RelativeTime';
import { cn } from '@/lib/utils/cn';
import type { NotificationRow } from '@/types/database';

/** Slide-out panel from the bell icon: recent alerts with mark-as-read. */
export function NotificationCenter() {
  const t = useTranslations('notifications');
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: items = [] } = useQuery<NotificationRow[]>({
    queryKey: ['notifications'],
    staleTime: 30_000,
    queryFn: async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30);
      return data ?? [];
    },
  });

  // New notifications arrive in real time.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('notifications-feed')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const unread = items.filter((n) => !n.read_at).length;

  const markAllRead = async () => {
    const supabase = createClient();
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .is('read_at', null);
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={`${t('title')}${unread ? ` (${unread})` : ''}`}
        className="relative rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Bell className="h-4 w-4" aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/40"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <aside
            className="absolute right-0 top-0 flex h-full w-full max-w-sm flex-col border-l bg-card shadow-xl"
            onClick={(e) => e.stopPropagation()}
            aria-label={t('title')}
          >
            <div className="flex items-center justify-between border-b p-4">
              <h2 className="font-semibold">{t('title')}</h2>
              <Button variant="ghost" size="sm" onClick={markAllRead} disabled={unread === 0}>
                {t('markAllRead')}
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 p-10 text-center">
                  <BellOff className="h-8 w-8 text-muted-foreground" aria-hidden />
                  <p className="font-medium">{t('empty')}</p>
                  <p className="text-sm text-muted-foreground">{t('emptyBody')}</p>
                </div>
              ) : (
                items.map((n) => (
                  <Link
                    key={n.id}
                    href={n.href ?? '#'}
                    onClick={() => setOpen(false)}
                    className={cn(
                      'block border-b p-4 hover:bg-accent/50',
                      !n.read_at && 'bg-accent/30'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">{n.title}</p>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        <RelativeTime utc={n.created_at} />
                      </span>
                    </div>
                    {n.body && <p className="mt-1 text-xs text-muted-foreground">{n.body}</p>}
                  </Link>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
