'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Receipt } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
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
import { TransactionStatusBadge } from '@/components/transactions/TransactionStatusBadge';
import { TransactionDetailDrawer } from '@/components/transactions/TransactionDetailDrawer';
import type { Transaction } from '@/types/database';
import type { TransactionWithItems } from '@/components/transactions/types';

/** Live transaction stream via Supabase Realtime; click a row for full detail. */
export function TransactionFeed({
  initialTransactions,
}: {
  initialTransactions: TransactionWithItems[];
}) {
  const t = useTranslations('transactions');
  const [transactions, setTransactions] = useState(initialTransactions);
  const [selected, setSelected] = useState<TransactionWithItems | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('transactions-feed')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'transactions' },
        async (payload) => {
          const tx = payload.new as Transaction;
          // Fetch relations for the new row, then prepend.
          const { data } = await supabase
            .from('transactions')
            .select('*, machines(name), transaction_items(*, products(name, image_url))')
            .eq('id', tx.id)
            .single();
          if (data) setTransactions((prev) => [data as TransactionWithItems, ...prev].slice(0, 200));
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (transactions.length === 0) {
    return (
      <EmptyState icon={Receipt} title={t('noTransactionsTitle')} body={t('noTransactionsBody')} />
    );
  }

  return (
    <>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('time')}</TableHead>
              <TableHead>{t('machine')}</TableHead>
              <TableHead>{t('customer')}</TableHead>
              <TableHead>{t('items')}</TableHead>
              <TableHead className="text-right">{t('total')}</TableHead>
              <TableHead>{t('status')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map((tx) => (
              <TableRow
                key={tx.id}
                className="cursor-pointer"
                onClick={() => setSelected(tx)}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setSelected(tx);
                }}
              >
                <TableCell>
                  <RelativeTime utc={tx.created_at} />
                </TableCell>
                <TableCell>{tx.machines?.name}</TableCell>
                <TableCell className="font-mono text-xs">
                  {tx.customer_card_hash ? `…${tx.customer_card_hash.slice(-4)}` : '—'}
                </TableCell>
                <TableCell>
                  {tx.transaction_items
                    .map((i) => `${i.quantity}× ${i.products?.name ?? '?'}`)
                    .join(', ')}
                </TableCell>
                <TableCell className="text-right">
                  <FormattedMoney cents={tx.total_cents} currency={tx.currency} />
                </TableCell>
                <TableCell>
                  <TransactionStatusBadge status={tx.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {selected && (
        <TransactionDetailDrawer transaction={selected} onClose={() => setSelected(null)} />
      )}
    </>
  );
}
