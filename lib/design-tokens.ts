/**
 * Status color semantics — use these everywhere, never improvise.
 * Status is never conveyed by color alone: always pair with icon or label.
 */

export type StatusTone = 'healthy' | 'warning' | 'critical' | 'neutral' | 'info';

export const STATUS_TONES: Record<
  StatusTone,
  { text: string; bg: string; border: string; dot: string }
> = {
  healthy: {
    text: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-500',
  },
  warning: {
    text: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    dot: 'bg-amber-500',
  },
  critical: {
    text: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-500/10',
    border: 'border-red-500/30',
    dot: 'bg-red-500',
  },
  neutral: {
    text: 'text-slate-500 dark:text-slate-400',
    bg: 'bg-slate-400/10',
    border: 'border-slate-400/30',
    dot: 'bg-slate-400',
  },
  info: {
    text: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/30',
    dot: 'bg-blue-500',
  },
};

import type { MachineStatus, TransactionStatus, AnomalyStatus } from '@/types/database';

export const MACHINE_STATUS_TONE: Record<MachineStatus, StatusTone> = {
  online: 'healthy',
  alert: 'warning',
  offline: 'critical',
  maintenance: 'neutral',
};

export const TRANSACTION_STATUS_TONE: Record<TransactionStatus, StatusTone> = {
  completed: 'healthy',
  flagged: 'warning',
  pending_review: 'warning',
  charged_manual: 'info',
  refunded: 'neutral',
};

export const ANOMALY_STATUS_TONE: Record<AnomalyStatus, StatusTone> = {
  pending: 'warning',
  resolved_charged: 'healthy',
  resolved_dismissed: 'neutral',
  escalated: 'critical',
};

/** Shared chart palette (Recharts). */
export const CHART_COLORS = {
  primary: '#10b981', // emerald-500
  secondary: '#3b82f6', // blue-500
  comparison: '#94a3b8', // slate-400
  warning: '#f59e0b', // amber-500
  critical: '#ef4444', // red-500
  forecast: '#8b5cf6', // violet-500
};

/** Map pin colors keyed by machine status (hex for Mapbox markers). */
export const MAP_PIN_COLORS: Record<MachineStatus, string> = {
  online: '#10b981',
  alert: '#f59e0b',
  offline: '#ef4444',
  maintenance: '#94a3b8',
};
