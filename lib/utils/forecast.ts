/**
 * Revenue forecasting: 30-day rolling projection from trailing daily revenue,
 * smoothed with a 7-day rolling average.
 */

export function rollingAverage(series: number[], window: number): number[] {
  return series.map((_, i) => {
    const slice = series.slice(Math.max(0, i - window + 1), i + 1);
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });
}

/** Projects `days` of future daily revenue (cents) from a historical daily series. */
export function forecastRevenue(dailyCents: number[], days: number): number[] {
  if (dailyCents.length === 0) return Array.from({ length: days }, () => 0);
  const smoothed = rollingAverage(dailyCents, 7);
  const baseline = smoothed[smoothed.length - 1] ?? 0;

  // Simple linear trend across the smoothed series, dampened to avoid
  // runaway projections from short histories.
  const n = smoothed.length;
  let slope = 0;
  if (n >= 14) {
    const recent = smoothed.slice(-7).reduce((a, b) => a + b, 0) / 7;
    const earlier = smoothed.slice(-14, -7).reduce((a, b) => a + b, 0) / 7;
    slope = (recent - earlier) / 7;
  }

  return Array.from({ length: days }, (_, i) =>
    Math.max(0, Math.round(baseline + slope * (i + 1) * 0.5))
  );
}
