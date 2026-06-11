'use client';

import { useTranslations } from 'next-intl';
import { AlertOctagon } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Route-segment error boundary — no white screens, ever. */
export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('common');
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
      <AlertOctagon className="h-10 w-10 text-red-500" aria-hidden />
      <h2 className="text-lg font-semibold">{t('error')}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{t('errorBody')}</p>
      <Button onClick={reset}>{t('reload')}</Button>
    </div>
  );
}
