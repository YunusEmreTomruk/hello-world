'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Circle, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { usePersistedState } from '@/lib/hooks/usePersistedState';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface Step {
  key: string;
  href: string;
  done: boolean;
}

/** Guided setup checklist for new orgs; hides once all steps complete or dismissed. */
export function OnboardingChecklist() {
  const t = useTranslations('onboarding');
  const [dismissed, setDismissed, hydrated] = usePersistedState('onboarding-dismissed', false);

  const { data: steps } = useQuery<Step[]>({
    queryKey: ['onboarding-state'],
    staleTime: 60_000,
    queryFn: async () => {
      const supabase = createClient();
      const [machines, products, planograms, prices, org] = await Promise.all([
        supabase.from('machines').select('id', { count: 'exact', head: true }),
        supabase.from('products').select('id', { count: 'exact', head: true }),
        supabase.from('planograms').select('id', { count: 'exact', head: true }),
        supabase.from('prices').select('id', { count: 'exact', head: true }),
        supabase.from('organizations').select('stripe_account_id').single(),
      ]);
      return [
        { key: 'addMachine', href: '/settings/machines', done: (machines.count ?? 0) > 0 },
        { key: 'uploadProducts', href: '/products', done: (products.count ?? 0) > 0 },
        { key: 'setPlanogram', href: '/', done: (planograms.count ?? 0) > 0 },
        { key: 'configurePricing', href: '/settings/pricing', done: (prices.count ?? 0) > 0 },
        {
          key: 'setPayoutBank',
          href: '/financials',
          done: !!org.data?.stripe_account_id,
        },
      ];
    },
  });

  if (!hydrated || dismissed || !steps) return null;
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;

  return (
    <Card className="border-emerald-500/30">
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle>
          {t('title')}{' '}
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            {t('progress', { done, total: steps.length })}
          </span>
        </CardTitle>
        <button
          onClick={() => setDismissed(true)}
          aria-label={t('dismiss')}
          className="rounded-md p-1 text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((s) => (
            <li key={s.key}>
              <Link
                href={s.href}
                className="flex items-center gap-2 rounded-md p-2 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {s.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span className={s.done ? 'text-muted-foreground line-through' : ''}>
                  {t(s.key)}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
