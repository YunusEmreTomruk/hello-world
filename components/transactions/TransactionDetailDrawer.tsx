'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { FormattedMoney } from '@/components/shared/FormattedMoney';
import { TransactionStatusBadge } from '@/components/transactions/TransactionStatusBadge';
import { GlossaryTerm } from '@/components/shared/GlossaryTerm';
import { STATUS_TONES } from '@/lib/design-tokens';
import { confidenceBand } from '@/lib/utils/confidence';
import { cn } from '@/lib/utils/cn';
import type { TransactionWithItems } from '@/components/transactions/types';

interface TransactionDetailDrawerProps {
  transaction: TransactionWithItems;
  onClose: () => void;
}

/** Right-side drawer: per-item confidence scores, Stripe status, deep links. */
export function TransactionDetailDrawer({ transaction, onClose }: TransactionDetailDrawerProps) {
  const t = useTranslations('transactions');

  return (
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose} role="presentation">
      <aside
        className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col overflow-y-auto border-l bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
        aria-label={t('detailTitle')}
      >
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="font-semibold">{t('detailTitle')}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="space-y-6 p-4">
          <div className="flex items-center justify-between">
            <TransactionStatusBadge status={transaction.status} />
            <span className="text-lg font-bold">
              <FormattedMoney cents={transaction.total_cents} currency={transaction.currency} />
            </span>
          </div>

          <div className="space-y-3">
            {transaction.transaction_items.map((item) => {
              const fused = item.fused_confidence ?? 0;
              const tone = STATUS_TONES[confidenceBand(fused)];
              return (
                <div key={item.id} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between">
                    <p className="font-medium">
                      {item.quantity}× {item.products?.name ?? '—'}
                    </p>
                    <FormattedMoney
                      cents={item.unit_price_cents * item.quantity}
                      currency={transaction.currency}
                    />
                  </div>
                  <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    {(
                      [
                        ['yolo', item.yolo_confidence],
                        ['spatial', item.spatial_confidence],
                        ['fused', item.fused_confidence],
                      ] as const
                    ).map(([key, value]) => (
                      <div key={key}>
                        <dt className="text-muted-foreground">
                          {key === 'fused' ? (
                            <GlossaryTerm term="fusedConfidence">{t(key)}</GlossaryTerm>
                          ) : (
                            t(key)
                          )}
                        </dt>
                        <dd
                          className={cn(
                            'font-semibold tabular-nums',
                            value !== null && key === 'fused' ? tone.text : ''
                          )}
                        >
                          {value !== null ? `${Math.round(value * 100)}%` : '—'}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              );
            })}
          </div>

          <dl className="space-y-1 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{t('paymentIntent')}</dt>
              <dd className="font-mono text-xs">{transaction.stripe_payment_intent_id ?? '—'}</dd>
            </div>
          </dl>

          <div className="flex gap-3 text-sm">
            <Link href={`/machines/${transaction.machine_id}`} className="text-primary hover:underline">
              {t('viewMachine')}
            </Link>
            {transaction.customer_id && (
              <Link href="/settings/security" className="text-primary hover:underline">
                {t('viewCustomer')}
              </Link>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
