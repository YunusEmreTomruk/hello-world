'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Command } from 'cmdk';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Box,
  ClipboardList,
  LayoutDashboard,
  MonitorSmartphone,
  Package,
  User,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { hasMinRole } from '@/components/shared/RBACGate';

/**
 * Global Cmd+K / Ctrl+K palette: machines, products, customers, pages,
 * quick actions. Results respect the current user's role.
 */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const t = useTranslations();
  const { data: me } = useCurrentUser();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const { data: searchData } = useQuery({
    queryKey: ['command-palette-data'],
    enabled: open,
    staleTime: 60_000,
    queryFn: async () => {
      const supabase = createClient();
      const [machines, products] = await Promise.all([
        supabase.from('machines').select('id, name, location_name').limit(100),
        supabase.from('products').select('id, name, sku').limit(200),
      ]);
      return { machines: machines.data ?? [], products: products.data ?? [] };
    },
  });

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router]
  );

  const pages = useMemo(() => {
    const all = [
      { label: t('nav.dashboard'), href: '/', icon: LayoutDashboard, minRole: 'viewer' as const },
      { label: t('nav.transactions'), href: '/transactions', icon: ClipboardList, minRole: 'viewer' as const },
      { label: t('nav.anomalies'), href: '/transactions/anomalies', icon: AlertTriangle, minRole: 'route_operator' as const },
      { label: t('nav.inventory'), href: '/inventory', icon: Box, minRole: 'restocker' as const },
      { label: t('nav.products'), href: '/products', icon: Package, minRole: 'viewer' as const },
      { label: t('nav.analytics'), href: '/analytics', icon: LayoutDashboard, minRole: 'viewer' as const },
      { label: t('nav.financials'), href: '/financials', icon: LayoutDashboard, minRole: 'master_admin' as const },
    ];
    if (!me) return [];
    return all.filter((p) => hasMinRole(me.role, p.minRole));
  }, [t, me]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-[15vh]"
      onClick={() => setOpen(false)}
      role="presentation"
    >
      <Command
        label={t('common.commandPalette')}
        className="w-full max-w-xl overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command.Input
          autoFocus
          placeholder={t('common.commandPalette')}
          className="w-full border-b bg-transparent px-4 py-3 text-sm outline-none placeholder:text-muted-foreground"
        />
        <Command.List className="max-h-80 overflow-y-auto p-2">
          <Command.Empty className="px-3 py-6 text-center text-sm text-muted-foreground">
            {t('common.noResults')}
          </Command.Empty>

          <Command.Group
            heading={t('common.quickActions')}
            className="text-xs text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5"
          >
            {me && hasMinRole(me.role, 'route_operator') && (
              <Command.Item
                onSelect={() => go('/transactions/anomalies')}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent"
              >
                <AlertTriangle className="h-4 w-4" aria-hidden /> {t('common.goToAnomalies')}
              </Command.Item>
            )}
            {me && hasMinRole(me.role, 'master_admin') && (
              <Command.Item
                onSelect={() => go('/inventory/picklists?generate=1')}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent"
              >
                <ClipboardList className="h-4 w-4" aria-hidden /> {t('common.generatePickLists')}
              </Command.Item>
            )}
          </Command.Group>

          <Command.Group
            heading={t('nav.machines')}
            className="text-xs text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5"
          >
            {searchData?.machines.map((m) => (
              <Command.Item
                key={m.id}
                value={`${m.name} ${m.location_name ?? ''}`}
                onSelect={() => go(`/machines/${m.id}`)}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent"
              >
                <MonitorSmartphone className="h-4 w-4" aria-hidden />
                <span>{m.name}</span>
                <span className="text-xs text-muted-foreground">{m.location_name}</span>
              </Command.Item>
            ))}
          </Command.Group>

          <Command.Group
            heading={t('nav.products')}
            className="text-xs text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5"
          >
            {searchData?.products.map((p) => (
              <Command.Item
                key={p.id}
                value={`${p.name} ${p.sku}`}
                onSelect={() => go('/products')}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent"
              >
                <Package className="h-4 w-4" aria-hidden />
                <span>{p.name}</span>
                <span className="text-xs text-muted-foreground">{p.sku}</span>
              </Command.Item>
            ))}
          </Command.Group>

          <Command.Group
            heading={t('nav.settings')}
            className="text-xs text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5"
          >
            {pages.map((p) => (
              <Command.Item
                key={p.href}
                value={p.label}
                onSelect={() => go(p.href)}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent"
              >
                <p.icon className="h-4 w-4" aria-hidden /> {p.label}
              </Command.Item>
            ))}
            <Command.Item
              value="profile settings user"
              onSelect={() => go('/settings/profile')}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-foreground aria-selected:bg-accent"
            >
              <User className="h-4 w-4" aria-hidden /> {t('nav.profile')}
            </Command.Item>
          </Command.Group>
        </Command.List>
      </Command>
    </div>
  );
}
