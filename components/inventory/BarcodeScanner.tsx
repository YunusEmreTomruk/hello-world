'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ScanBarcode, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface BarcodeScannerProps {
  onScan: (barcode: string) => void;
  onSkip: () => void;
}

/**
 * Camera barcode verification via @zxing/browser. Optional — skipping is
 * allowed but reported to the caller for audit logging.
 */
export function BarcodeScanner({ onScan, onSkip }: BarcodeScannerProps) {
  const t = useTranslations('inventory');
  const [active, setActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!active || !videoRef.current) return;
    let controls: { stop: () => void } | undefined;
    let cancelled = false;

    void (async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        controls = await reader.decodeFromVideoDevice(
          undefined,
          videoRef.current!,
          (result) => {
            if (result && !cancelled) {
              onScan(result.getText());
              setActive(false);
            }
          }
        );
      } catch {
        setActive(false); // no camera permission — skip path stays available
      }
    })();

    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [active, onScan]);

  if (!active) {
    return (
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => setActive(true)}
          className="min-h-[44px] flex-1"
        >
          <ScanBarcode className="h-4 w-4" aria-hidden /> {t('scanBarcode')}
        </Button>
        <Button type="button" variant="ghost" onClick={onSkip} className="min-h-[44px]">
          {t('skipScan')}
        </Button>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-md border">
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video ref={videoRef} className="h-48 w-full object-cover" />
      <Button
        type="button"
        variant="secondary"
        size="icon"
        onClick={() => setActive(false)}
        className="absolute right-2 top-2"
        aria-label={t('skipScan')}
      >
        <X className="h-4 w-4" aria-hidden />
      </Button>
    </div>
  );
}
