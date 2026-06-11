import { getTranslations } from 'next-intl/server';
import { OnboardWizard } from '@/components/products/OnboardWizard';

export default async function ProductOnboardPage() {
  const t = await getTranslations('products');
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{t('onboardProduct')}</h1>
      <OnboardWizard />
    </div>
  );
}
