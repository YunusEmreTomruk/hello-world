'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PackageOpen } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { AdjustStockModal } from '@/components/inventory/AdjustStockModal';
import { RBACGate } from '@/components/shared/RBACGate';
import { usePersistedState } from '@/lib/hooks/usePersistedState';

export interface InventoryRow {
  id: string;
  capacity: number;
  current_stock: number;
  reorder_point: number;
  shelf_index: number;
  slot_index: number;
  products: { id: string; name: string; sku: string } | null;
  planograms: { is_active: boolean; machines: { id: string; name: string } };
}

export function InventoryTable({ rows }: { rows: InventoryRow[] }) {
  const t = useTranslations('inventory');
  const [needsRestockOnly, setNeedsRestockOnly] = usePersistedState(
    'inventory-needs-restock-only',
    false
  );
  const [adjusting, setAdjusting] = useState<InventoryRow | null>(null);
  const [optimistic, setOptimistic] = useState<Record<string, number>>({});

  const visible = useMemo(() => {
    const withStock = rows.map((r) => ({
      ...r,
      current_stock: optimistic[r.id] ?? r.current_stock,
    }));
    return needsRestockOnly
      ? withStock.filter((r) => r.current_stock <= r.reorder_point)
      : withStock;
  }, [rows, needsRestockOnly, optimistic]);

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={PackageOpen}
        title={t('noPickListsTitle')}
        body={t('noPickListsBody')}
        cta={{ label: t('generateNow'), href: '/inventory/picklists' }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <label className="flex w-fit items-center gap-2 text-sm">
        <Switch
          checked={needsRestockOnly}
          onCheckedChange={setNeedsRestockOnly}
          aria-label={t('needsRestockOnly')}
        />
        {t('needsRestockOnly')}
      </label>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('machine')}</TableHead>
              <TableHead>{t('product')}</TableHead>
              <TableHead>{t('stock')}</TableHead>
              <TableHead>{t('fill')}</TableHead>
              <TableHead>{t('status')}</TableHead>
              <TableHead className="text-right">{t('adjustStock')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((r) => {
              const fill = r.capacity > 0 ? r.current_stock / r.capacity : 0;
              const tone =
                r.current_stock === 0
                  ? 'critical'
                  : r.current_stock <= r.reorder_point
                    ? 'warning'
                    : 'healthy';
              const label =
                tone === 'critical' ? t('empty') : tone === 'warning' ? t('low') : t('ok');
              return (
                <TableRow key={r.id}>
                  <TableCell>{r.planograms.machines.name}</TableCell>
                  <TableCell>
                    <p className="font-medium">{r.products?.name ?? '—'}</p>
                    <p className="text-xs text-muted-foreground">
                      {t('slot', {
                        label: `${String.fromCharCode(65 + r.shelf_index)}${r.slot_index + 1}`,
                      })}
                    </p>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {r.current_stock}/{r.capacity}
                  </TableCell>
                  <TableCell className="w-32">
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-valuenow={Math.round(fill * 100)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={
                          tone === 'critical'
                            ? 'h-full bg-red-500'
                            : tone === 'warning'
                              ? 'h-full bg-amber-500'
                              : 'h-full bg-emerald-500'
                        }
                        style={{ width: `${Math.round(fill * 100)}%` }}
                      />
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge tone={tone} label={label} />
                  </TableCell>
                  <TableCell className="text-right">
                    <RBACGate minRole="restocker">
                      <Button variant="ghost" size="sm" onClick={() => setAdjusting(r)}>
                        {t('adjustStock')}
                      </Button>
                    </RBACGate>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {adjusting && (
        <AdjustStockModal
          slot={adjusting}
          onClose={() => setAdjusting(null)}
          onApplied={(slotId, newStock) =>
            setOptimistic((prev) => ({ ...prev, [slotId]: newStock }))
          }
        />
      )}
    </div>
  );
}
