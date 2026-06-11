import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Package } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { FormattedMoney } from '@/components/shared/FormattedMoney';

export const revalidate = 30;

const PAGE_SIZE = 50;

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: { page?: string; category?: string };
}) {
  const t = await getTranslations('products');
  const supabase = createClient();
  const page = Math.max(1, Number.parseInt(searchParams.page ?? '1', 10) || 1);

  let query = supabase
    .from('products')
    .select('*, prices(price_cents, currency, machine_id)', { count: 'exact' })
    .order('name')
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (searchParams.category) query = query.eq('category', searchParams.category);

  const { data: products, count } = await query;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
        <div className="flex gap-2">
          <Link
            href="/products/onboard"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            {t('onboardProduct')}
          </Link>
        </div>
      </div>

      {(products ?? []).length === 0 ? (
        <EmptyState
          icon={Package}
          title={t('noProductsTitle')}
          body={t('noProductsBody')}
          cta={{ label: t('onboardProduct'), href: '/products/onboard' }}
        />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('sku')}</TableHead>
                <TableHead>{t('name')}</TableHead>
                <TableHead>{t('brand')}</TableHead>
                <TableHead>{t('category')}</TableHead>
                <TableHead>{t('trained')}</TableHead>
                <TableHead className="text-right">{t('globalPrice')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(products ?? []).map((p) => {
                const globalPrice = p.prices?.find(
                  (pr: { machine_id: string | null }) => pr.machine_id === null
                );
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>{p.brand}</TableCell>
                    <TableCell>{p.category}</TableCell>
                    <TableCell>
                      <StatusBadge
                        tone={p.is_trained ? 'healthy' : 'warning'}
                        label={p.is_trained ? t('trained') : t('notTrained')}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      {globalPrice ? (
                        <FormattedMoney
                          cents={globalPrice.price_cents}
                          currency={globalPrice.currency}
                        />
                      ) : (
                        '—'
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {(count ?? 0) > PAGE_SIZE && (
        <nav className="flex justify-center gap-2 text-sm" aria-label="Pagination">
          {page > 1 && (
            <Link href={`/products?page=${page - 1}`} className="rounded-md border px-3 py-1.5 hover:bg-accent">
              ←
            </Link>
          )}
          {page * PAGE_SIZE < (count ?? 0) && (
            <Link href={`/products?page=${page + 1}`} className="rounded-md border px-3 py-1.5 hover:bg-accent">
              →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
