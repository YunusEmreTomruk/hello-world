'use client';

import { useTranslations } from 'next-intl';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { MACHINE_STATUS_TONE } from '@/lib/design-tokens';
import type { MachineStatus } from '@/types/database';

export function MachineStatusBadge({ status }: { status: MachineStatus }) {
  const t = useTranslations('machineStatus');
  return <StatusBadge tone={MACHINE_STATUS_TONE[status]} label={t(status)} />;
}
