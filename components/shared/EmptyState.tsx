import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  body: string;
  cta?: { label: string; onClick?: () => void; href?: string };
}

/** Designed empty state: icon + one-sentence explanation + primary CTA. */
export function EmptyState({ icon: Icon, title, body, cta }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-6 py-16 text-center">
      <Icon className="h-10 w-10 text-muted-foreground" aria-hidden />
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="max-w-sm text-sm text-muted-foreground">{body}</p>
      {cta &&
        (cta.href ? (
          <a
            href={cta.href}
            className="mt-2 inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {cta.label}
          </a>
        ) : (
          <Button onClick={cta.onClick} className="mt-2">
            {cta.label}
          </Button>
        ))}
    </div>
  );
}
