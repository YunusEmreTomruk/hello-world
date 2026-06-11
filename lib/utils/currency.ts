/**
 * All monetary values are stored as integer cents.
 * This is the single place currency is formatted — never hardcode symbols.
 */
export function formatCurrency(cents: number, currency: string, locale = 'en'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(cents / 100);
}

export function formatNumber(value: number, locale = 'en'): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatPercent(ratio: number, locale = 'en', digits = 0): string {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: digits,
  }).format(ratio);
}
