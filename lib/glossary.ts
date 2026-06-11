/**
 * Single source of truth for domain term definitions.
 * Rendered via <GlossaryTerm> as dotted-underline tooltips.
 * Keys are i18n message ids under "glossary." in the message catalogs.
 */
export const GLOSSARY_TERMS = [
  'fusedConfidence',
  'sellThroughRate',
  'preAuthHold',
  'planogramMismatch',
  'healthScore',
  'pickList',
  'reorderPoint',
  'sentryMode',
] as const;

export type GlossaryTermKey = (typeof GLOSSARY_TERMS)[number];
