'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface TypedConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  body: string;
  /** The exact string the user must type (machine name, amount, customer id). */
  confirmValue: string;
  confirmLabel: string;
  destructive?: boolean;
}

/**
 * Tier-3 confirmation for irreversible financial actions:
 * the user must type an exact value before the action is enabled.
 */
export function TypedConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmValue,
  confirmLabel,
  destructive = true,
}: TypedConfirmDialogProps) {
  const t = useTranslations('common');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const matches = typed.trim() === confirmValue;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      setTyped('');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title={title} description={body}>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="typed-confirm">{t('typeToConfirm', { value: confirmValue })}</Label>
          <Input
            id="typed-confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            disabled={!matches || busy}
            onClick={handleConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
