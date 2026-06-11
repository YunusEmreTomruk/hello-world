/**
 * Maps deep link for "Navigate" actions — Apple Maps on Apple devices,
 * Google Maps everywhere else.
 */
export function navigateUrl(lat: number, lng: number): string {
  const isApple =
    typeof navigator !== 'undefined' && /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  return isApple
    ? `https://maps.apple.com/?daddr=${lat},${lng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
