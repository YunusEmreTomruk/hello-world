import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { TransactionFeed } from '@/components/transactions/TransactionFeed';

export const revalidate = 30;

export default async function TransactionsPage() {
  const t = await getTranslations('transactions');
  const supabase = createClient();

  const { data: transactions } = await supabase
    .from('transactions')
    .select('*, machines(name), transaction_items(*, products(name, image_url))')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
      <TransactionFeed initialTransactions={transactions ?? []} />
    </div>
  );
}
