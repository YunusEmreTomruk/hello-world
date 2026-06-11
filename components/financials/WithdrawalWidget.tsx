'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { RelativeTime } from '@/components/shared/RelativeTime';
import { FormattedMoney } from '@/components/shared/FormattedMoney';
import { TypedConfirmDialog } from '@/components/shared/TypedConfirmDialog';
import { formatCurrency } from '@/lib/utils/currency';
import type { Payout, PayoutStatus } from '@/types/database';
import type { StatusTone } from '@/lib/design-tokens';

const PAYOUT_TONE: Record<PayoutStatus, StatusTone> = {
  processing: 'info',
  paid: 'healthy',
  failed: 'critical',
};

interface WithdrawalWidgetProps {
  availableCents: number;
  currency: string;
  payouts: Payout[];
}

/**
 * Stripe Connect payout. Irreversible financial action → typed confirmation
 * (the operator must type the exact amount).
 */
export function WithdrawalWidget({ availableCents, currency, payouts }: WithdrawalWidgetProps) {
  const t = useTranslations('financials');
  const locale = useLocale();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  const amountLabel = formatCurrency(availableCents, currency, locale);

  const withdraw = async () => {
    const res = await fetch('/api/internal/payout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountCents: availableCents }),
    });
    if (!res.ok) {
      toast.error(
        'Payout failed — no transfer was created. Verify your Stripe Connect account and retry.'
      );
      return;
    }
    toast.success(t('withdraw'));
    router.refresh();
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>{t('payoutHistory')}</CardTitle>
        <Button onClick={() => setConfirming(true)} disabled={availableCents <= 0}>
          {t('withdraw')}
        </Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('lastAttempt')}</TableHead>
              <TableHead>{t('amount')}</TableHead>
              <TableHead>Stripe</TableHead>
              <TableHead>{t('title')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payouts.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <RelativeTime utc={p.created_at} />
                </TableCell>
                <TableCell>
                  <FormattedMoney cents={p.amount_cents} currency={p.currency} />
                </TableCell>
                <TableCell className="font-mono text-xs">{p.stripe_transfer_id ?? '—'}</TableCell>
                <TableCell>
                  <StatusBadge tone={PAYOUT_TONE[p.status]} label={p.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>

      <TypedConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={withdraw}
        title={t('withdrawConfirmTitle')}
        body={t('withdrawConfirmBody')}
        confirmValue={amountLabel}
        confirmLabel={t('withdraw')}
        destructive={false}
      />
    </Card>
  );
}
