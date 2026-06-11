'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Banknote } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { EmptyState } from '@/components/shared/EmptyState';
import { RelativeTime } from '@/components/shared/RelativeTime';
import { FormattedMoney } from '@/components/shared/FormattedMoney';
import { TypedConfirmDialog } from '@/components/shared/TypedConfirmDialog';
import type { Customer } from '@/types/database';

/** Debt management queue: retry now, or forgive (typed confirmation). */
export function DebtQueue({ debtors, currency }: { debtors: Customer[]; currency: string }) {
  const t = useTranslations('financials');
  const router = useRouter();
  const [forgiving, setForgiving] = useState<Customer | null>(null);

  const retryNow = async (customerId: string) => {
    const res = await fetch('/api/internal/debt-retry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerId }),
    });
    if (res.ok) {
      toast.success(t('retryNow'));
      router.refresh();
    } else {
      toast.error('Retry failed — the card was declined again. Next automatic attempt stays scheduled.');
    }
  };

  const forgive = async () => {
    if (!forgiving) return;
    const res = await fetch('/api/internal/forgive-debt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerId: forgiving.id }),
    });
    if (res.ok) {
      toast.success(t('forgiveDebt'));
      router.refresh();
    } else {
      toast.error('Forgive failed — the debt is unchanged. Try again.');
    }
  };

  if (debtors.length === 0) {
    return <EmptyState icon={Banknote} title={t('noDebtTitle')} body={t('noDebtBody')} />;
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ID</TableHead>
            <TableHead>{t('amount')}</TableHead>
            <TableHead>{t('failureCount')}</TableHead>
            <TableHead>{t('nextAttempt')}</TableHead>
            <TableHead className="text-right">—</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {debtors.map((c) => (
            <TableRow key={c.id}>
              <TableCell className="font-mono text-xs">…{c.card_hash.slice(-4)}</TableCell>
              <TableCell>
                <FormattedMoney cents={c.outstanding_debt_cents} currency={currency} />
              </TableCell>
              <TableCell>{c.debt_failure_count}</TableCell>
              <TableCell>
                {c.next_debt_retry_at ? <RelativeTime utc={c.next_debt_retry_at} /> : '—'}
              </TableCell>
              <TableCell className="space-x-2 text-right">
                <Button variant="outline" size="sm" onClick={() => retryNow(c.id)}>
                  {t('retryNow')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setForgiving(c)}>
                  {t('forgiveDebt')}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {forgiving && (
        <TypedConfirmDialog
          open
          onClose={() => setForgiving(null)}
          onConfirm={forgive}
          title={t('forgiveDebt')}
          body={t('forgiveConfirmBody')}
          confirmValue={forgiving.card_hash.slice(-4)}
          confirmLabel={t('forgiveDebt')}
        />
      )}
    </div>
  );
}
