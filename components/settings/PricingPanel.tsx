'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { FormattedMoney } from '@/components/shared/FormattedMoney';
import { RBACGate } from '@/components/shared/RBACGate';

interface PriceRow {
  id: string;
  price_cents: number;
  currency: string;
  machine_id: string | null;
  valid_from: string;
  valid_to: string | null;
}

interface ProductWithPrices {
  id: string;
  name: string;
  sku: string;
  prices: PriceRow[];
}

interface PricingPanelProps {
  products: ProductWithPrices[];
  machines: { id: string; org_id: string; name: string }[];
  orgCurrency: string;
}

/** Global price table with inline edit + push-to-e-ink trigger. */
export function PricingPanel({ products, machines, orgCurrency }: PricingPanelProps) {
  const t = useTranslations('settings');
  const tp = useTranslations('products');
  const router = useRouter();
  const { data: me } = useCurrentUser();
  const [editing, setEditing] = useState<string | null>(null);
  const [draftPrice, setDraftPrice] = useState('');
  const [syncing, setSyncing] = useState(false);

  const currentGlobal = (p: ProductWithPrices) =>
    p.prices
      .filter((pr) => pr.machine_id === null && (!pr.valid_to || new Date(pr.valid_to) > new Date()))
      .sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0] ?? null;

  const savePrice = async (product: ProductWithPrices) => {
    if (!me) return;
    const cents = Math.round(Number.parseFloat(draftPrice) * 100);
    if (!Number.isFinite(cents) || cents < 0) return;
    const supabase = createClient();

    // New price row supersedes the old one (price history is preserved).
    const old = currentGlobal(product);
    if (old) {
      await supabase.from('prices').update({ valid_to: new Date().toISOString() }).eq('id', old.id);
    }
    const { error } = await supabase.from('prices').insert({
      org_id: me.orgId,
      product_id: product.id,
      machine_id: null,
      price_cents: cents,
      currency: orgCurrency,
    });
    if (error) {
      toast.error('Price save failed — the old price is still active. Try again.');
      return;
    }
    await supabase.from('activity_events').insert({
      org_id: me.orgId,
      actor_id: me.user.id,
      event_type: 'pricing_change',
      summary: `Price updated: ${product.name}`,
    });
    setEditing(null);
    router.refresh();
  };

  const pushToEink = async () => {
    setSyncing(true);
    const res = await fetch('/api/internal/sync-eink', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ machineIds: machines.map((m) => m.id) }),
    });
    setSyncing(false);
    if (res.ok) toast.success(t('einkSynced'));
    else toast.error('E-ink sync failed — tags still show old prices. Retry when machines are online.');
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>{t('globalPrices')}</CardTitle>
        <RBACGate minRole="master_admin">
          <Button variant="outline" onClick={pushToEink} disabled={syncing}>
            {t('pushToEink')}
          </Button>
        </RBACGate>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tp('sku')}</TableHead>
              <TableHead>{tp('name')}</TableHead>
              <TableHead className="text-right">{tp('globalPrice')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((p) => {
              const price = currentGlobal(p);
              return (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                  <TableCell>{p.name}</TableCell>
                  <TableCell className="text-right">
                    {editing === p.id ? (
                      <span className="inline-flex items-center gap-2">
                        <Input
                          autoFocus
                          type="number"
                          step="0.01"
                          min="0"
                          value={draftPrice}
                          onChange={(e) => setDraftPrice(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void savePrice(p);
                            if (e.key === 'Escape') setEditing(null);
                          }}
                          className="h-8 w-28 text-right"
                          aria-label={tp('globalPrice')}
                        />
                        <Button size="sm" onClick={() => savePrice(p)}>
                          ✓
                        </Button>
                      </span>
                    ) : (
                      <RBACGate
                        minRole="master_admin"
                        fallback={
                          price ? (
                            <FormattedMoney cents={price.price_cents} currency={price.currency} />
                          ) : (
                            <span>—</span>
                          )
                        }
                      >
                        <button
                          className="rounded px-2 py-1 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          onClick={() => {
                            setEditing(p.id);
                            setDraftPrice(price ? (price.price_cents / 100).toFixed(2) : '');
                          }}
                        >
                          {price ? (
                            <FormattedMoney cents={price.price_cents} currency={price.currency} />
                          ) : (
                            '—'
                          )}
                        </button>
                      </RBACGate>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
