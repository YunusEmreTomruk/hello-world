'use client';

import { useLocale } from 'next-intl';
import { formatCurrency } from '@/lib/utils/currency';

/** Client wrapper so server components can render locale-aware money. */
export function FormattedMoney({ cents, currency }: { cents: number; currency: string }) {
  const locale = useLocale();
  return <span className="tabular-nums">{formatCurrency(cents, currency, locale)}</span>;
}
