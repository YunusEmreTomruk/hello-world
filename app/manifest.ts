import type { MetadataRoute } from 'next';

/** PWA manifest — the restocker views are installable on iOS/Android. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'NEXOMAT',
    short_name: 'NEXOMAT',
    description: 'Smart cooler operator control plane',
    start_url: '/inventory/picklists',
    display: 'standalone',
    background_color: '#0b1220',
    theme_color: '#10b981',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
