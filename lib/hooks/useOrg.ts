'use client';

import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import type { Organization } from '@/types/database';

export function useOrg() {
  return useQuery<Organization | null>({
    queryKey: ['org'],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const supabase = createClient();
      const { data } = await supabase.from('organizations').select('*').single();
      return data ?? null;
    },
  });
}
