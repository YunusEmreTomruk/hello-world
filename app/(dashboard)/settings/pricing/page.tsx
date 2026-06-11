import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { PricingPanel } from '@/components/settings/PricingPanel';

export const revalidate = 30;

export default async function PricingPage() {
  const t = await getTranslations('settings');
  const supabase = createClient();

  const [{ data: products }, { data: machines }, { data: org }] = await Promise.all([
    supabase
      .from('products')
      .select('id, name, sku, prices(id, price_cents, currency, machine_id, valid_from, valid_to)')
      .order('name'),
    supabase
      .from('machines')
      .select('id, org_id, name')
      .eq('is_decommissioned', false)
      .order('name'),
    supabase.from('organizations').select('currency').single(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('pricingTitle')}</h1>
      <PricingPanel
        products={products ?? []}
        machines={machines ?? []}
        orgCurrency={org?.currency ?? 'USD'}
      />
    </div>
  );
}
