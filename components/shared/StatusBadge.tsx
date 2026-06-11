import { Circle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { STATUS_TONES, type StatusTone } from '@/lib/design-tokens';
import { cn } from '@/lib/utils/cn';

interface StatusBadgeProps {
  tone: StatusTone;
  label: string;
  className?: string;
}

/** Status chip — color is always paired with a text label (never color alone). */
export function StatusBadge({ tone, label, className }: StatusBadgeProps) {
  const t = STATUS_TONES[tone];
  return (
    <Badge className={cn(t.bg, t.border, t.text, className)}>
      <Circle className={cn('h-2 w-2 fill-current', t.text)} aria-hidden />
      {label}
    </Badge>
  );
}
