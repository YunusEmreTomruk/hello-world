'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { RelativeTime } from '@/components/shared/RelativeTime';
import { RBACGate } from '@/components/shared/RBACGate';
import type { Profile, UserRole } from '@/types/database';

const ASSIGNABLE_ROLES: UserRole[] = ['master_admin', 'route_operator', 'restocker', 'viewer'];

/** Team management: invite by email, change roles, remove members (admin only). */
export function TeamPanel({ members }: { members: Profile[] }) {
  const t = useTranslations('team');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const { data: me } = useCurrentUser();
  const [inviting, setInviting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('viewer');
  const [removing, setRemoving] = useState<Profile | null>(null);

  const invite = async () => {
    const res = await fetch('/api/internal/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
    });
    if (res.ok) {
      toast.success(t('inviteSent', { email: inviteEmail }));
      setInviting(false);
      setInviteEmail('');
      router.refresh();
    } else {
      toast.error('Invite failed — no email was sent. Check the address and try again.');
    }
  };

  const changeRole = async (profileId: string, role: UserRole) => {
    const supabase = createClient();
    const { error } = await supabase.from('profiles').update({ role }).eq('id', profileId);
    if (error) {
      toast.error('Role change failed — permissions are unchanged. Try again.');
    } else {
      router.refresh();
    }
  };

  const remove = async () => {
    if (!removing) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ is_active: false })
      .eq('id', removing.id);
    if (error) {
      toast.error('Remove failed — the member still has access. Try again.');
    } else {
      toast.success(t('remove'));
      router.refresh();
    }
    setRemoving(null);
  };

  return (
    <div className="space-y-4">
      <RBACGate minRole="master_admin">
        <Button onClick={() => setInviting(true)}>
          <UserPlus className="h-4 w-4" aria-hidden /> {t('invite')}
        </Button>
      </RBACGate>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('title')}</TableHead>
              <TableHead>{t('role')}</TableHead>
              <TableHead>{t('lastActive')}</TableHead>
              <TableHead className="text-right">—</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members
              .filter((m) => m.is_active)
              .map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <p className="font-medium">{m.full_name ?? '—'}</p>
                    <p className="text-xs text-muted-foreground">{m.email}</p>
                  </TableCell>
                  <TableCell>
                    {me?.role === 'master_admin' && m.id !== me.user.id ? (
                      <Select
                        value={m.role}
                        onChange={(e) => changeRole(m.id, e.target.value as UserRole)}
                        className="h-8 w-44 text-xs"
                        aria-label={t('role')}
                      >
                        {ASSIGNABLE_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {t(`roles.${r}`)}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      t(`roles.${m.role}`)
                    )}
                  </TableCell>
                  <TableCell>
                    {m.last_active_at ? <RelativeTime utc={m.last_active_at} /> : '—'}
                  </TableCell>
                  <TableCell className="text-right">
                    <RBACGate minRole="master_admin">
                      {m.id !== me?.user.id && (
                        <Button variant="ghost" size="sm" onClick={() => setRemoving(m)}>
                          {t('remove')}
                        </Button>
                      )}
                    </RBACGate>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={inviting} onClose={() => setInviting(false)} title={t('invite')}>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="invite-email">Email</Label>
            <Input
              id="invite-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite-role">{t('role')}</Label>
            <Select
              id="invite-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as UserRole)}
            >
              {ASSIGNABLE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`roles.${r}`)}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setInviting(false)}>
              {tCommon('cancel')}
            </Button>
            <Button onClick={invite} disabled={!inviteEmail}>
              {t('invite')}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Semi-destructive: confirm modal with consequence text */}
      <Dialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={t('remove')}
        description={removing ? t('removeConfirm', { name: removing.full_name ?? removing.email }) : ''}
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setRemoving(null)}>
            {tCommon('cancel')}
          </Button>
          <Button variant="destructive" onClick={remove}>
            {t('remove')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
