'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { ClipboardList } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { OfflineBanner } from '@/components/shared/OfflineBanner';
import { RelativeTime } from '@/components/shared/RelativeTime';
import { RBACGate } from '@/components/shared/RBACGate';
import { PickListView, type PickListWithItems } from '@/components/inventory/PickListView';
import type { PickListStatus } from '@/types/database';
import type { StatusTone } from '@/lib/design-tokens';

const STATUS_TONE: Record<PickListStatus, StatusTone> = {
  pending: 'neutral',
  in_progress: 'info',
  completed: 'healthy',
};

export function PickListHub({ pickLists }: { pickLists: PickListWithItems[] }) {
  const t = useTranslations('inventory');
  const router = useRouter();
  const [open, setOpen] = useState<PickListWithItems | null>(null);
  const [generating, setGenerating] = useState(false);

  const generateNow = async () => {
    setGenerating(true);
    const res = await fetch('/api/internal/generate-picklists', { method: 'POST' });
    setGenerating(false);
    if (res.ok) {
      toast.success(t('pickListsTitle'));
      router.refresh();
    } else {
      toast.error(
        'Pick list generation failed — no lists were created. Retry, or check machine planograms.'
      );
    }
  };

  if (open) {
    return <PickListView pickList={open} onBack={() => setOpen(null)} />;
  }

  return (
    <div className="space-y-4">
      <OfflineBanner />
      <RBACGate minRole="master_admin">
        <Button onClick={generateNow} disabled={generating}>
          {t('generateNow')}
        </Button>
      </RBACGate>

      {pickLists.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={t('noPickListsTitle')}
          body={t('noPickListsBody')}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pickLists.map((pl) => {
            const itemCount = pl.pick_list_items.length;
            return (
              <Card key={pl.id}>
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <CardTitle>{pl.machines?.name}</CardTitle>
                  <StatusBadge tone={STATUS_TONE[pl.status]} label={pl.status} />
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    {itemCount} × · <RelativeTime utc={pl.generated_at} />
                  </p>
                  <Button
                    variant="outline"
                    className="min-h-[44px] w-full"
                    onClick={() => setOpen(pl)}
                  >
                    {pl.status === 'pending' ? t('startRestock') : t('pickListsTitle')}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
