'use client';

import { useCallback, useEffect, useState } from 'react';

/** Smart defaults & memory: persists UI state (filters, toggles) per user in localStorage. */
export function usePersistedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`nexomat:${key}`);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      // corrupted entry — fall back to initial
    }
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const set = useCallback(
    (next: T) => {
      setValue(next);
      try {
        window.localStorage.setItem(`nexomat:${key}`, JSON.stringify(next));
      } catch {
        // storage full or unavailable — state still works in-memory
      }
    },
    [key]
  );

  return [value, set, hydrated] as const;
}
