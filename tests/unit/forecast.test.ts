import { describe, expect, it } from 'vitest';
import { forecastRevenue, rollingAverage } from '@/lib/utils/forecast';

describe('rollingAverage', () => {
  it('smooths a series over the window', () => {
    expect(rollingAverage([10, 20, 30], 2)).toEqual([10, 15, 25]);
  });
});

describe('forecastRevenue', () => {
  it('returns zeros for empty history', () => {
    expect(forecastRevenue([], 5)).toEqual([0, 0, 0, 0, 0]);
  });

  it('projects a flat series flat', () => {
    const result = forecastRevenue(Array.from({ length: 30 }, () => 10000), 30);
    expect(result).toHaveLength(30);
    for (const v of result) expect(v).toBe(10000);
  });

  it('never projects negative revenue', () => {
    const declining = Array.from({ length: 30 }, (_, i) => Math.max(0, 10000 - i * 1000));
    const result = forecastRevenue(declining, 30);
    for (const v of result) expect(v).toBeGreaterThanOrEqual(0);
  });
});
