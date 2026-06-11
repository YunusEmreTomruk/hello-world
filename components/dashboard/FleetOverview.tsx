'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { LayoutGrid, Map as MapIcon, MonitorSmartphone } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { usePersistedState } from '@/lib/hooks/usePersistedState';
import { KPIBar } from '@/components/dashboard/KPIBar';
import { FleetMap } from '@/components/dashboard/FleetMap';
import { MachineGrid } from '@/components/dashboard/MachineGrid';
import { OnboardingChecklist } from '@/components/dashboard/OnboardingChecklist';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';
import type { Machine } from '@/types/database';

interface FleetOverviewProps {
  initialMachines: Machine[];
  pendingAnomalies: number;
  revenueTodayCents: number;
  currency: string;
}

export function FleetOverview({
  initialMachines,
  pendingAnomalies,
  revenueTodayCents,
  currency,
}: FleetOverviewProps) {
  const t = useTranslations('dashboard');
  const router = useRouter();
  const [machines, setMachines] = useState(initialMachines);
  const [view, setView] = usePersistedState<'map' | 'grid'>('dashboard-view', 'map');

  // Live status updates: machine rows + telemetry drive pins and KPIs.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('fleet-status')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'machines' },
        (payload) => {
          const updated = payload.new as Machine;
          setMachines((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (machines.length === 0) {
    return (
      <>
        <OnboardingChecklist />
        <EmptyState
          icon={MonitorSmartphone}
          title={t('noMachinesTitle')}
          body={t('noMachinesBody')}
          cta={{ label: t('addFirstMachine'), onClick: () => router.push('/settings/machines') }}
        />
      </>
    );
  }

  const online = machines.filter((m) => m.status === 'online').length;

  return (
    <div className="space-y-6">
      <OnboardingChecklist />
      <KPIBar
        revenueTodayCents={revenueTodayCents}
        currency={currency}
        activeMachines={online}
        totalMachines={machines.length}
        pendingAnomalies={pendingAnomalies}
      />
      <div className="flex items-center justify-end gap-1" role="group" aria-label="View toggle">
        <Button
          variant={view === 'map' ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => setView('map')}
          aria-pressed={view === 'map'}
        >
          <MapIcon className="h-4 w-4" aria-hidden /> {t('mapView')}
        </Button>
        <Button
          variant={view === 'grid' ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => setView('grid')}
          aria-pressed={view === 'grid'}
        >
          <LayoutGrid className="h-4 w-4" aria-hidden /> {t('gridView')}
        </Button>
      </div>
      <div className={cn(view === 'map' ? 'block' : 'hidden')}>
        <FleetMap machines={machines} />
      </div>
      <div className={cn(view === 'grid' ? 'block' : 'hidden')}>
        <MachineGrid machines={machines} />
      </div>
    </div>
  );
}
