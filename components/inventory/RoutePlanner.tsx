'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Map as MapIcon, Navigation, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/shared/EmptyState';
import { RBACGate } from '@/components/shared/RBACGate';
import { navigateUrl } from '@/lib/utils/navigate';
import type { RouteRow } from '@/types/database';

interface MachineOption {
  id: string;
  name: string;
  location_name: string | null;
  lat: number | null;
  lng: number | null;
}

interface RoutePlannerProps {
  routes: (RouteRow & { profiles: { full_name: string | null } | null })[];
  machines: MachineOption[];
  restockers: { id: string; full_name: string | null }[];
}

/** Named restock routes: ordered stop list with reorder controls and Navigate deep links. */
export function RoutePlanner({ routes, machines, restockers }: RoutePlannerProps) {
  const t = useTranslations('routes');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const { data: me } = useCurrentUser();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [assignee, setAssignee] = useState('');
  const [stops, setStops] = useState<string[]>([]);

  const machineById = new Map(machines.map((m) => [m.id, m]));

  const move = (index: number, dir: -1 | 1) => {
    setStops((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });
  };

  const createRoute = async () => {
    if (!me || !name || stops.length === 0) return;
    const supabase = createClient();
    const { error } = await supabase.from('routes').insert({
      org_id: me.orgId,
      name,
      assigned_to: assignee || null,
      stop_order: stops,
      status: 'scheduled',
    });
    if (error) {
      toast.error('Route save failed — nothing was created. Try again.');
      return;
    }
    setCreating(false);
    setName('');
    setStops([]);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <RBACGate minRole="route_operator">
        <Button onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" aria-hidden /> {t('newRoute')}
        </Button>
      </RBACGate>

      {routes.length === 0 ? (
        <EmptyState icon={MapIcon} title={t('noRoutesTitle')} body={t('noRoutesBody')} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {routes.map((r) => (
            <Card key={r.id}>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle>{r.name}</CardTitle>
                <span className="text-sm text-muted-foreground">
                  {t('stops', { count: r.stop_order.length })}
                </span>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  {r.profiles?.full_name ?? '—'} · {r.scheduled_date ?? '—'}
                </p>
                <ol className="space-y-1">
                  {r.stop_order.map((machineId, i) => {
                    const m = machineById.get(machineId);
                    if (!m) return null;
                    return (
                      <li key={machineId} className="flex items-center justify-between gap-2 text-sm">
                        <span>
                          {i + 1}. {m.name}
                        </span>
                        {m.lat !== null && m.lng !== null && (
                          <a
                            href={navigateUrl(m.lat, m.lng)}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1 text-primary hover:underline"
                          >
                            <Navigation className="h-3.5 w-3.5" aria-hidden />
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={creating} onClose={() => setCreating(false)} title={t('newRoute')}>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="route-name">{t('title')}</Label>
            <Input id="route-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="route-assignee">{t('assignTo')}</Label>
            <Select id="route-assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              <option value="">—</option>
              {restockers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="route-add-stop">{t('stops', { count: stops.length })}</Label>
            <Select
              id="route-add-stop"
              value=""
              onChange={(e) => {
                if (e.target.value && !stops.includes(e.target.value)) {
                  setStops((prev) => [...prev, e.target.value]);
                }
              }}
            >
              <option value="">+</option>
              {machines
                .filter((m) => !stops.includes(m.id))
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </Select>
            <ol className="space-y-1">
              {stops.map((id, i) => (
                <li key={id} className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm">
                  <span>
                    {i + 1}. {machineById.get(id)?.name}
                  </span>
                  <span className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => move(i, -1)} aria-label="Move up">
                      <ArrowUp className="h-4 w-4" aria-hidden />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => move(i, 1)} aria-label="Move down">
                      <ArrowDown className="h-4 w-4" aria-hidden />
                    </Button>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreating(false)}>
              {tCommon('cancel')}
            </Button>
            <Button onClick={createRoute} disabled={!name || stops.length === 0}>
              {tCommon('save')}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
