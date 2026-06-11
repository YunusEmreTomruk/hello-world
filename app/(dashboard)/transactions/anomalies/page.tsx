import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { AnomalyQueue } from '@/components/transactions/AnomalyQueue';

export const revalidate = 30;

export default async function AnomaliesPage() {
  const t = await getTranslations('anomalies');
  const supabase = createClient();

  // FIFO triage: pending first, oldest first.
  const { data: anomalies } = await supabase
    .from('anomalies')
    .select(
      '*, machines(name), transactions(id, total_cents, currency, customer_id, customer_card_hash, transaction_items(*, products(name, image_url)))'
    )
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(100);

  const { data: products } = await supabase
    .from('products')
    .select('id, name, sku')
    .order('name');

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
      <AnomalyQueue initialAnomalies={anomalies ?? []} products={products ?? []} />
    </div>
  );
}
