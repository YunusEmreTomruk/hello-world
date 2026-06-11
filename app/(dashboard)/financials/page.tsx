import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FormattedMoney } from '@/components/shared/FormattedMoney';
import { WithdrawalWidget } from '@/components/financials/WithdrawalWidget';
import Link from 'next/link';

export const revalidate = 30;

export default async function FinancialsPage() {
  const t = await getTranslations('financials');
  const supabase = createClient();

  // Server-side role check on top of RLS: financials are master_admin only.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user?.id ?? '')
    .single();
  if (!profile || !['master_admin', 'super_admin'].includes(profile.role)) redirect('/');

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const [org, mtd, debt, payouts] = await Promise.all([
    supabase.from('organizations').select('currency, stripe_account_id').single(),
    supabase
      .from('transactions')
      .select('total_cents')
      .gte('created_at', monthStart.toISOString())
      .in('status', ['completed', 'charged_manual']),
    supabase.from('customers').select('outstanding_debt_cents').gt('outstanding_debt_cents', 0),
    supabase.from('payouts').select('*').order('created_at', { ascending: false }).limit(20),
  ]);

  const currency = org.data?.currency ?? 'USD';
  const mtdCents = (mtd.data ?? []).reduce((s, r) => s + r.total_cents, 0);
  const debtCents = (debt.data ?? []).reduce((s, r) => s + r.outstanding_debt_cents, 0);
  // Balance comes from Stripe Connect in production; MTD minus paid payouts is
  // the placeholder until the account is connected.
  const paidOut = (payouts.data ?? [])
    .filter((p) => p.status === 'paid')
    .reduce((s, p) => s + p.amount_cents, 0);
  const availableCents = Math.max(0, mtdCents - paidOut);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <Link href="/financials/debt" className="text-sm text-primary hover:underline">
          {t('debtQueue')}
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>{t('mtdRevenue')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              <FormattedMoney cents={mtdCents} currency={currency} />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('outstandingDebt')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-2xl font-bold ${debtCents > 0 ? 'text-amber-500' : ''}`}>
              <FormattedMoney cents={debtCents} currency={currency} />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('availableBalance')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-emerald-500">
              <FormattedMoney cents={availableCents} currency={currency} />
            </p>
          </CardContent>
        </Card>
      </div>

      <WithdrawalWidget
        availableCents={availableCents}
        currency={currency}
        payouts={payouts.data ?? []}
      />
    </div>
  );
}
