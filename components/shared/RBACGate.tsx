'use client';

import type { ReactNode } from 'react';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import type { UserRole } from '@/types/database';

const ROLE_RANK: Record<UserRole, number> = {
  viewer: 0,
  restocker: 1,
  route_operator: 2,
  master_admin: 3,
  super_admin: 4,
};

interface RBACGateProps {
  /** Minimum role required (hierarchical) — or an explicit allowlist. */
  minRole?: UserRole;
  allow?: UserRole[];
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Hides children unless the current user's role qualifies.
 * UI-gating only — real enforcement lives in RLS policies and API route checks.
 */
export function RBACGate({ minRole, allow, children, fallback = null }: RBACGateProps) {
  const { data } = useCurrentUser();
  if (!data) return <>{fallback}</>;

  const permitted = allow
    ? allow.includes(data.role)
    : minRole
      ? ROLE_RANK[data.role] >= ROLE_RANK[minRole]
      : true;

  return permitted ? <>{children}</> : <>{fallback}</>;
}

export function hasMinRole(role: UserRole, minRole: UserRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minRole];
}
