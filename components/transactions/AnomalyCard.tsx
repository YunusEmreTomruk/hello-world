'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Ban, Play } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { RelativeTime } from '@/components/shared/RelativeTime';
import { FormattedMoney } from '@/components/shared/FormattedMoney';
import { IncidentVideoPlayer } from '@/components/transactions/IncidentVideoPlayer';
import { RBACGate } from '@/components/shared/RBACGate';
import { cn } from '@/lib/utils/cn';
import type { Anomaly } from '@/types/database';
import type { TransactionItemWithProduct } from '@/components/transactions/types';

export type AnomalyWithContext = Anomaly & {
  machines: { name: string } | null;
  transactions:
    | {
        id: string;
        total_cents: number;
        currency: string;
        customer_id: string | null;
        customer_card_hash: string | null;
        transaction_items: TransactionItemWithProduct[];
      }
    | null;
};

interface AnomalyCardProps {
  anomaly: AnomalyWithContext;
  products: { id: string; name: string; sku: string }[];
  isActive: boolean;
  isSelected: boolean;
  onToggleSelect: () => void;
  onFocus: () => void;
  onResolved: () => void;
}

interface TicketLine {
  productId: string;
  quantity: number;
}

/**
 * Single anomaly in the triage queue: clip player, detection vs planogram
 * context, and the Manual Billing Recovery flow (charge or dismiss).
 * Listens for custom events dispatched by the queue's keyboard handler.
 */
export function AnomalyCard({
  anomaly,
  products,
  isActive,
  isSelected,
  onToggleSelect,
  onFocus,
  onResolved,
}: AnomalyCardProps) {
  const t = useTranslations('anomalies');
  const tCommon = useTranslations('common');
  const tTx = useTranslations('transactions');
  const { data: me } = useCurrentUser();
  const rootRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [charging, setCharging] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [dismissReason, setDismissReason] = useState('');
  const [ticket, setTicket] = useState<TicketLine[]>([]);
  const [busy, setBusy] = useState(false);

  const currency = anomaly.transactions?.currency ?? 'USD';

  // Keyboard triage hooks dispatched from AnomalyQueue.
  useEffect(() => {
    const el = rootRef.current?.parentElement;
    if (!el) return;
    const onPlay = () => setPlaying((v) => !v);
    const onCharge = () => setCharging(true);
    const onDismiss = () => setDismissing(true);
    el.addEventListener('nexomat:playclip', onPlay);
    el.addEventListener('nexomat:charge', onCharge);
    el.addEventListener('nexomat:dismiss', onDismiss);
    return () => {
      el.removeEventListener('nexomat:playclip', onPlay);
      el.removeEventListener('nexomat:charge', onCharge);
      el.removeEventListener('nexomat:dismiss', onDismiss);
    };
  }, []);

  const addLine = () => {
    const first = products[0];
    if (first) setTicket((prev) => [...prev, { productId: first.id, quantity: 1 }]);
  };

  const charge = async () => {
    if (!me || ticket.length === 0) return;
    setBusy(true);
    const res = await fetch('/api/internal/charge-anomaly', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anomalyId: anomaly.id, items: ticket }),
    });
    setBusy(false);
    if (!res.ok) {
      toast.error(
        'Charge failed — card declined or unreachable. Customer queued for debt retry.'
      );
      return;
    }
    toast.success(t('charged'));
    setCharging(false);
    onResolved();
  };

  const dismiss = async () => {
    if (!me || !dismissReason.trim()) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('anomalies')
      .update({
        status: 'resolved_dismissed',
        resolution_note: dismissReason,
        resolved_by: me.user.id,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', anomaly.id);
    setBusy(false);
    if (error) {
      toast.error('Dismiss failed — the anomaly is still pending. Try again.');
      return;
    }
    toast.success(t('dismissed'));
    setDismissing(false);
    onResolved();
  };

  const banCustomer = async () => {
    if (!me || !anomaly.transactions?.customer_id) return;
    const supabase = createClient();
    await supabase
      .from('customers')
      .update({
        is_blacklisted: true,
        blacklist_reason: `Banned from anomaly ${anomaly.id}`,
        blacklisted_at: new Date().toISOString(),
        blacklisted_by: me.user.id,
      })
      .eq('id', anomaly.transactions.customer_id);
    toast.success(t('title'));
  };

  return (
    <div ref={rootRef}>
      <Card
        className={cn('transition-shadow', isActive && 'ring-2 ring-emerald-500/60')}
        onClick={onFocus}
      >
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={isSelected}
                onChange={onToggleSelect}
                onClick={(e) => e.stopPropagation()}
                aria-label={t('bulkDismiss')}
                className="h-5 w-5 accent-emerald-500"
              />
              <StatusBadge tone="warning" label={t(`type_${anomaly.type}`)} />
              <span className="text-sm text-muted-foreground">
                {anomaly.machines?.name} · <RelativeTime utc={anomaly.created_at} />
              </span>
            </div>
            {anomaly.transactions && (
              <FormattedMoney cents={anomaly.transactions.total_cents} currency={currency} />
            )}
          </div>

          {anomaly.description && <p className="text-sm">{anomaly.description}</p>}

          {/* AI detection vs planogram expectation */}
          {anomaly.transactions && anomaly.transactions.transaction_items.length > 0 && (
            <dl className="grid grid-cols-2 gap-3 rounded-md border p-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">{t('detected')}</dt>
                <dd>
                  {anomaly.transactions.transaction_items
                    .map(
                      (i) =>
                        `${i.quantity}× ${i.products?.name ?? '?'} (${Math.round((i.fused_confidence ?? 0) * 100)}%)`
                    )
                    .join(', ')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t('expected')}</dt>
                <dd className="text-muted-foreground">—</dd>
              </div>
            </dl>
          )}

          {playing && anomaly.clip_url && (
            <IncidentVideoPlayer clipPath={anomaly.clip_url} playing={playing} />
          )}

          <div className="flex flex-wrap gap-2">
            {anomaly.clip_url && (
              <Button variant="outline" size="sm" onClick={() => setPlaying((v) => !v)}>
                <Play className="h-4 w-4" aria-hidden /> {t('playClip')}
              </Button>
            )}
            <Button size="sm" onClick={() => setCharging(true)}>
              {t('chargeCustomer')}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setDismissing(true)}>
              {t('dismissNoCharge')}
            </Button>
            <RBACGate minRole="master_admin">
              {anomaly.transactions?.customer_id && (
                <Button variant="ghost" size="sm" onClick={banCustomer}>
                  <Ban className="h-4 w-4" aria-hidden /> {tTx('banCustomer')}
                </Button>
              )}
            </RBACGate>
          </div>
        </CardContent>
      </Card>

      {/* Manual Billing Recovery — charge flow */}
      <Dialog open={charging} onClose={() => setCharging(false)} title={t('chargeCustomer')}>
        <div className="space-y-4">
          {ticket.map((line, i) => (
            <div key={i} className="flex items-end gap-2">
              <div className="flex-1 space-y-1">
                <Label htmlFor={`ticket-product-${i}`}>{t('addToTicket')}</Label>
                <Select
                  id={`ticket-product-${i}`}
                  value={line.productId}
                  onChange={(e) =>
                    setTicket((prev) =>
                      prev.map((l, j) => (j === i ? { ...l, productId: e.target.value } : l))
                    )
                  }
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="w-24 space-y-1">
                <Label htmlFor={`ticket-qty-${i}`}>×</Label>
                <Input
                  id={`ticket-qty-${i}`}
                  type="number"
                  min={1}
                  value={line.quantity}
                  onChange={(e) =>
                    setTicket((prev) =>
                      prev.map((l, j) =>
                        j === i ? { ...l, quantity: Number.parseInt(e.target.value, 10) || 1 } : l
                      )
                    )
                  }
                />
              </div>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={addLine}>
            {t('addToTicket')}
          </Button>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCharging(false)}>
              {tCommon('cancel')}
            </Button>
            <Button onClick={charge} disabled={busy || ticket.length === 0}>
              {t('chargeCustomer')}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Dismiss flow */}
      <Dialog open={dismissing} onClose={() => setDismissing(false)} title={t('dismissNoCharge')}>
        <div className="space-y-4">
          <Textarea
            autoFocus
            value={dismissReason}
            onChange={(e) => setDismissReason(e.target.value)}
            placeholder={t('dismissReason')}
            aria-label={t('dismissReason')}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDismissing(false)}>
              {tCommon('cancel')}
            </Button>
            <Button onClick={dismiss} disabled={busy || !dismissReason.trim()}>
              {t('dismissNoCharge')}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
