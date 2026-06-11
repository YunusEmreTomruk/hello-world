'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { MAP_PIN_COLORS } from '@/lib/design-tokens';
import { MachineGrid } from '@/components/dashboard/MachineGrid';
import { navigateUrl } from '@/lib/utils/navigate';
import type { Machine } from '@/types/database';

interface FleetMapProps {
  machines: Machine[];
}

/**
 * Mapbox GL fleet map with color-coded status pins. Falls back to the grid
 * when no Mapbox token is configured (local/dev without keys).
 */
export function FleetMap({ machines }: FleetMapProps) {
  const t = useTranslations('dashboard');
  const tStatus = useTranslations('machineStatus');
  const containerRef = useRef<HTMLDivElement>(null);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

  useEffect(() => {
    if (!token || !containerRef.current) return;
    let cancelled = false;
    let map: import('mapbox-gl').Map | undefined;
    const markers: import('mapbox-gl').Marker[] = [];

    void (async () => {
      const mapboxgl = (await import('mapbox-gl')).default;
      await import('mapbox-gl/dist/mapbox-gl.css' as string).catch(() => undefined);
      if (cancelled || !containerRef.current) return;

      mapboxgl.accessToken = token;
      const located = machines.filter((m) => m.lat !== null && m.lng !== null);
      const center: [number, number] = located.length
        ? [located[0]!.lng!, located[0]!.lat!]
        : [29.0, 41.0];

      map = new mapboxgl.Map({
        container: containerRef.current,
        style: 'mapbox://styles/mapbox/dark-v11',
        center,
        zoom: 11,
      });

      for (const m of located) {
        const popupHtml = `
          <div style="min-width:180px">
            <strong>${m.name}</strong>
            <div>${tStatus(m.status)} · ${m.location_name ?? ''}</div>
            <div style="margin-top:6px;display:flex;gap:10px">
              <a href="/machines/${m.id}">${t('viewDetails')}</a>
              <a href="${navigateUrl(m.lat!, m.lng!)}" target="_blank" rel="noreferrer">${t('navigate')}</a>
            </div>
          </div>`;
        const marker = new mapboxgl.Marker({ color: MAP_PIN_COLORS[m.status] })
          .setLngLat([m.lng!, m.lat!])
          .setPopup(new mapboxgl.Popup({ offset: 24 }).setHTML(popupHtml))
          .addTo(map);
        markers.push(marker);
      }
    })();

    return () => {
      cancelled = true;
      markers.forEach((mk) => mk.remove());
      map?.remove();
    };
  }, [machines, token, t, tStatus]);

  if (!token) {
    // No Mapbox token: show the grid so the dashboard stays usable.
    return <MachineGrid machines={machines} />;
  }

  return (
    <div
      ref={containerRef}
      className="h-[480px] w-full overflow-hidden rounded-lg border"
      role="application"
      aria-label="Fleet map"
    />
  );
}
