'use client';

import { useTranslations } from 'next-intl';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { TRANSACTION_STATUS_TONE } from '@/lib/design-tokens';
import type { TransactionStatus } from '@/types/database';

const LABEL_KEYS: Record<TransactionStatus, string> = {
  completed: 'statusCompleted',
  flagged: 'statusFlagged',
  pending_review: 'statusPendingReview',
  charged_manual: 'statusChargedManual',
  refunded: 'statusRefunded',
};

export function TransactionStatusBadge({ status }: { status: TransactionStatus }) {
  const t = useTranslations('transactions');
  return <StatusBadge tone={TRANSACTION_STATUS_TONE[status]} label={t(LABEL_KEYS[status])} />;
}
