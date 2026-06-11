'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Tooltip } from '@/components/ui/tooltip';
import type { GlossaryTermKey } from '@/lib/glossary';

interface GlossaryTermProps {
  term: GlossaryTermKey;
  children: ReactNode;
}

/** Dotted-underline tooltip with a plain-language definition from lib/glossary. */
export function GlossaryTerm({ term, children }: GlossaryTermProps) {
  const t = useTranslations('glossary');
  return (
    <Tooltip content={t(term)}>
      <span className="cursor-help underline decoration-dotted underline-offset-4">{children}</span>
    </Tooltip>
  );
}
