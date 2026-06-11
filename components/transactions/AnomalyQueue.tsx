'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { EmptyState } from '@/components/shared/EmptyState';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AnomalyCard } from '@/components/transactions/AnomalyCard';
import type { Anomaly } from '@/types/database';
import type { AnomalyWithContext } from '@/components/transactions/AnomalyCard';

interface AnomalyQueueProps {
  initialAnomalies: AnomalyWithContext[];
  products: { id: string; name: string; sku: string }[];
}

/**
 * The X-Ray triage inbox. Keyboard-first: J/K navigate, Space plays the clip,
 * C opens the charge flow, D the dismiss flow, ? shows the shortcut overlay.
 * Shortcuts never fire while an input/textarea has focus.
 */
export function AnomalyQueue({ initialAnomalies, products }: AnomalyQueueProps) {
  const t = useTranslations('anomalies');
  const tCommon = useTranslations('common');
  const { data: me } = useCurrentUser();
  const [anomalies, setAnomalies] = useState(initialAnomalies);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showHelp, setShowHelp] = useState(false);
  const [bulkDismissing, setBulkDismissing] = useState(false);
  const [bulkReason, setBulkReason] = useState('');
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // New anomalies arrive in real time at the back of the FIFO queue.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('anomaly-queue')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'anomalies' },
        async (payload) => {
          const row = payload.new as Anomaly;
          const { data } = await supabase
            .from('anomalies')
            .select(
              '*, machines(name), transactions(id, total_cents, currency, customer_id, customer_card_hash, transaction_items(*, products(name, image_url)))'
            )
            .eq('id', row.id)
            .single();
          if (data) {
            setAnomalies((prev) => [...prev, data as AnomalyWithContext]);
            toast.info(t('title'));
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [t]);

  const removeFromQueue = useCallback((id: string) => {
    setAnomalies((prev) => prev.filter((a) => a.id !== id));
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setActiveIndex((i) => Math.max(0, Math.min(i, anomalies.length - 2)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anomalies.length]);

  // Keyboard triage — guarded against firing inside form fields.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      ) {
        return;
      }
      const active = anomalies[activeIndex];
      switch (e.key) {
        case 'j':
        case 'J':
          setActiveIndex((i) => Math.min(i + 1, anomalies.length - 1));
          break;
        case 'k':
        case 'K':
          setActiveIndex((i) => Math.max(i - 1, 0));
          break;
        case '?':
          setShowHelp((v) => !v);
          break;
        case ' ':
          if (active) {
            e.preventDefault();
            cardRefs.current.get(active.id)?.dispatchEvent(new CustomEvent('nexomat:playclip'));
          }
          break;
        case 'c':
        case 'C':
          if (active) {
            cardRefs.current.get(active.id)?.dispatchEvent(new CustomEvent('nexomat:charge'));
          }
          break;
        case 'd':
        case 'D':
          if (active) {
            cardRefs.current.get(active.id)?.dispatchEvent(new CustomEvent('nexomat:dismiss'));
          }
          break;
        default:
          break;
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [anomalies, activeIndex]);

  // Keep the active card in view as J/K moves focus.
  useEffect(() => {
    const active = anomalies[activeIndex];
    if (active) {
      cardRefs.current.get(active.id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [activeIndex, anomalies]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const bulkDismiss = async () => {
    if (!me || !bulkReason.trim()) return;
    const ids = [...selected];
    const supabase = createClient();
    const { error } = await supabase
      .from('anomalies')
      .update({
        status: 'resolved_dismissed',
        resolution_note: bulkReason,
        resolved_by: me.user.id,
        resolved_at: new Date().toISOString(),
      })
      .in('id', ids);
    if (error) {
      toast.error('Bulk dismiss failed — the anomalies are still pending. Try again.');
      return;
    }
    setAnomalies((prev) => prev.filter((a) => !selected.has(a.id)));
    setSelected(new Set());
    setBulkDismissing(false);
    setBulkReason('');
    toast.success(t('dismissed'));
  };

  if (anomalies.length === 0) {
    return <EmptyState icon={CheckCircle2} title={t('allClear')} body={t('allClearBody')} />;
  }

  return (
    <div className="space-y-4 pb-12">
      {selected.size > 0 && (
        <div className="flex items-center justify-between rounded-lg border bg-card p-3">
          <span className="text-sm">{t('selectedCount', { count: selected.size })}</span>
          <Button variant="outline" size="sm" onClick={() => setBulkDismissing(true)}>
            {t('bulkDismiss')}
          </Button>
        </div>
      )}

      <div className="space-y-4">
        {anomalies.map((anomaly, index) => (
          <div
            key={anomaly.id}
            ref={(el) => {
              if (el) cardRefs.current.set(anomaly.id, el);
              else cardRefs.current.delete(anomaly.id);
            }}
          >
            <AnomalyCard
              anomaly={anomaly}
              products={products}
              isActive={index === activeIndex}
              isSelected={selected.has(anomaly.id)}
              onToggleSelect={() => toggleSelect(anomaly.id)}
              onFocus={() => setActiveIndex(index)}
              onResolved={() => removeFromQueue(anomaly.id)}
            />
          </div>
        ))}
      </div>

      {/* Persistent shortcut hint bar */}
      <div className="fixed inset-x-0 bottom-14 z-30 border-t bg-card/95 px-4 py-1.5 text-center text-xs text-muted-foreground backdrop-blur md:bottom-0">
        {t('shortcutsHint')}
      </div>

      <Dialog open={showHelp} onClose={() => setShowHelp(false)} title={t('shortcutsTitle')}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          {(
            [
              ['J / K', 'next / previous'],
              ['Space', t('playClip')],
              ['C', t('chargeCustomer')],
              ['D', t('dismissNoCharge')],
              ['?', t('shortcutsTitle')],
            ] as const
          ).map(([key, desc]) => (
            <div key={key} className="contents">
              <dt>
                <kbd className="rounded border bg-muted px-2 py-0.5 font-mono text-xs">{key}</kbd>
              </dt>
              <dd className="text-muted-foreground">{desc}</dd>
            </div>
          ))}
        </dl>
      </Dialog>

      <Dialog
        open={bulkDismissing}
        onClose={() => setBulkDismissing(false)}
        title={t('bulkDismiss')}
        description={t('selectedCount', { count: selected.size })}
      >
        <div className="space-y-4">
          <Textarea
            value={bulkReason}
            onChange={(e) => setBulkReason(e.target.value)}
            placeholder={t('dismissReason')}
            aria-label={t('dismissReason')}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBulkDismissing(false)}>
              {tCommon('cancel')}
            </Button>
            <Button onClick={bulkDismiss} disabled={!bulkReason.trim()}>
              {t('bulkDismiss')}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
