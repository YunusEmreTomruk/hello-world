'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { EmptyState } from '@/components/shared/EmptyState';
import { RelativeTime } from '@/components/shared/RelativeTime';
import { TypedConfirmDialog } from '@/components/shared/TypedConfirmDialog';
import { RBACGate } from '@/components/shared/RBACGate';
import type { Customer } from '@/types/database';

type BlacklistedCustomer = Customer & { profiles: { full_name: string | null } | null };

/** Customer blacklist: add with required reason, remove with typed confirmation. */
export function BlacklistPanel({
  blacklisted,
  currency: _currency,
}: {
  blacklisted: BlacklistedCustomer[];
  currency: string;
}) {
  const t = useTranslations('security');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const { data: me } = useCurrentUser();
  const [adding, setAdding] = useState(false);
  const [cardHash, setCardHash] = useState('');
  const [reason, setReason] = useState('');
  const [removing, setRemoving] = useState<BlacklistedCustomer | null>(null);

  const add = async () => {
    if (!me || !cardHash || !reason.trim()) return;
    const supabase = createClient();
    // Upsert: ban an existing customer record, or create one for the card hash.
    const { data: existing } = await supabase
      .from('customers')
      .select('id')
      .eq('card_hash', cardHash)
      .maybeSingle();

    const fields = {
      is_blacklisted: true,
      blacklist_reason: reason,
      blacklisted_at: new Date().toISOString(),
      blacklisted_by: me.user.id,
    };
    const { error } = existing
      ? await supabase.from('customers').update(fields).eq('id', existing.id)
      : await supabase
          .from('customers')
          .insert({ org_id: me.orgId, card_hash: cardHash, ...fields });

    if (error) {
      toast.error('Blacklist failed — the customer is NOT banned. Try again.');
      return;
    }
    toast.success(t('addToBlacklist'));
    setAdding(false);
    setCardHash('');
    setReason('');
    router.refresh();
  };

  const remove = async () => {
    if (!removing) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('customers')
      .update({ is_blacklisted: false, blacklist_reason: null })
      .eq('id', removing.id);
    if (error) {
      toast.error('Remove failed — the customer is still blacklisted.');
      return;
    }
    toast.success(t('removeFromBlacklist'));
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <RBACGate minRole="master_admin">
        <Button onClick={() => setAdding(true)}>{t('addToBlacklist')}</Button>
      </RBACGate>

      {blacklisted.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={t('noBlacklistTitle')} body={t('noBlacklistBody')} />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('cardHash')}</TableHead>
                <TableHead>{t('blacklistReason')}</TableHead>
                <TableHead>{t('blacklistedBy')}</TableHead>
                <TableHead className="text-right">—</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {blacklisted.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-xs">…{c.card_hash.slice(-4)}</TableCell>
                  <TableCell>{c.blacklist_reason}</TableCell>
                  <TableCell>
                    {c.profiles?.full_name ?? '—'}
                    {c.blacklisted_at && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        <RelativeTime utc={c.blacklisted_at} />
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <RBACGate minRole="master_admin">
                      <Button variant="ghost" size="sm" onClick={() => setRemoving(c)}>
                        {t('removeFromBlacklist')}
                      </Button>
                    </RBACGate>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={adding} onClose={() => setAdding(false)} title={t('addToBlacklist')}>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bl-card">{t('cardHash')}</Label>
            <Input id="bl-card" value={cardHash} onChange={(e) => setCardHash(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="bl-reason">{t('blacklistReason')}</Label>
            <Textarea id="bl-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAdding(false)}>
              {tCommon('cancel')}
            </Button>
            <Button onClick={add} disabled={!cardHash || !reason.trim()}>
              {t('addToBlacklist')}
            </Button>
          </div>
        </div>
      </Dialog>

      {removing && (
        <TypedConfirmDialog
          open
          onClose={() => setRemoving(null)}
          onConfirm={remove}
          title={t('removeFromBlacklist')}
          body={t('removeBlacklistConfirm')}
          confirmValue={removing.card_hash.slice(-4)}
          confirmLabel={t('removeFromBlacklist')}
        />
      )}
    </div>
  );
}
