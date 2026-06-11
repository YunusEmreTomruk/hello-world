'use client';

import { useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  AlertTriangle,
  BarChart3,
  Box,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Map,
  MonitorSmartphone,
  Moon,
  Package,
  Receipt,
  Settings,
  Snowflake,
  Sun,
  Wallet,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { hasMinRole } from '@/components/shared/RBACGate';
import { usePersistedState } from '@/lib/hooks/usePersistedState';
import { NotificationCenter } from '@/components/dashboard/NotificationCenter';
import { cn } from '@/lib/utils/cn';
import type { UserRole } from '@/types/database';

interface NavItem {
  href: string;
  labelKey: string;
  icon: typeof LayoutDashboard;
  minRole: UserRole;
  badge?: number;
}

export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const router = useRouter();
  const { data: me } = useCurrentUser();
  const [collapsed, setCollapsed] = usePersistedState('sidebar-collapsed', false);

  // Anomaly queue depth badge in the sidebar.
  const { data: pendingAnomalies } = useQuery({
    queryKey: ['anomaly-queue-depth'],
    refetchInterval: 60_000,
    enabled: !!me && hasMinRole(me.role, 'route_operator'),
    queryFn: async () => {
      const supabase = createClient();
      const { count } = await supabase
        .from('anomalies')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending');
      return count ?? 0;
    },
  });

  const items = useMemo<NavItem[]>(
    () => [
      { href: '/', labelKey: 'dashboard', icon: LayoutDashboard, minRole: 'viewer' },
      { href: '/transactions', labelKey: 'transactions', icon: Receipt, minRole: 'viewer' },
      {
        href: '/transactions/anomalies',
        labelKey: 'anomalies',
        icon: AlertTriangle,
        minRole: 'route_operator',
        badge: pendingAnomalies,
      },
      { href: '/inventory', labelKey: 'inventory', icon: Box, minRole: 'restocker' },
      { href: '/inventory/picklists', labelKey: 'pickLists', icon: ClipboardList, minRole: 'restocker' },
      { href: '/inventory/routes', labelKey: 'routes', icon: Map, minRole: 'restocker' },
      { href: '/products', labelKey: 'products', icon: Package, minRole: 'viewer' },
      { href: '/analytics', labelKey: 'analytics', icon: BarChart3, minRole: 'viewer' },
      { href: '/financials', labelKey: 'financials', icon: Wallet, minRole: 'master_admin' },
      { href: '/settings/team', labelKey: 'settings', icon: Settings, minRole: 'master_admin' },
    ],
    [pendingAnomalies]
  );

  const visible = items.filter((i) => !me || hasMinRole(me.role, i.minRole));

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.toggle('dark');
    document.cookie = `theme=${isDark ? 'dark' : 'light'}; path=/; max-age=31536000`;
  };

  const logout = async () => {
    await createClient().auth.signOut();
    router.replace('/login');
    router.refresh();
  };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar (desktop) */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen flex-col border-r bg-card transition-all md:flex',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        <div className="flex h-14 items-center gap-2 border-b px-4">
          <Snowflake className="h-5 w-5 shrink-0 text-emerald-500" aria-hidden />
          {!collapsed && <span className="font-bold tracking-tight">NEXOMAT</span>}
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-2" aria-label="Main">
          {visible.map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                {!collapsed && <span className="flex-1">{t(item.labelKey)}</span>}
                {!collapsed && !!item.badge && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center justify-center gap-2 border-t p-3 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" aria-hidden /> : <ChevronsLeft className="h-4 w-4" aria-hidden />}
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-4 border-b bg-background/80 px-4 backdrop-blur">
          <div className="flex items-center gap-2 md:hidden">
            <Snowflake className="h-5 w-5 text-emerald-500" aria-hidden />
            <span className="font-bold">NEXOMAT</span>
          </div>
          <div className="hidden text-sm text-muted-foreground md:block">
            {me?.user.full_name ?? me?.user.email}
            {me && (
              <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs">{me.role}</span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <NotificationCenter />
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Sun className="hidden h-4 w-4 dark:block" aria-hidden />
              <Moon className="block h-4 w-4 dark:hidden" aria-hidden />
            </button>
            <Link
              href="/settings/profile"
              aria-label={t('profile')}
              className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <MonitorSmartphone className="h-4 w-4" aria-hidden />
            </Link>
            <button
              onClick={logout}
              aria-label={t('logout')}
              className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogOut className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 pb-20 md:p-6 md:pb-6">{children}</main>

        {/* Bottom nav (mobile) — 44px+ touch targets */}
        <nav
          className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card md:hidden"
          aria-label="Mobile"
        >
          {visible.slice(0, 5).map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 py-2 text-[10px]',
                  active ? 'text-emerald-500' : 'text-muted-foreground'
                )}
              >
                <item.icon className="h-5 w-5" aria-hidden />
                {t(item.labelKey)}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
