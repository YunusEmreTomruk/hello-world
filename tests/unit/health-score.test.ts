import { describe, expect, it } from 'vitest';
import { computeHealthScore, healthBand } from '@/lib/utils/health-score';

describe('computeHealthScore', () => {
  it('returns 100 for a perfect machine', () => {
    const { score } = computeHealthScore({
      uptimePct: 1,
      anomalyRate: 0,
      tempStabilityPct: 1,
      avgFusedConfidence: 1,
    });
    expect(score).toBe(100);
  });

  it('returns 0 for a fully degraded machine', () => {
    const { score } = computeHealthScore({
      uptimePct: 0,
      anomalyRate: 1,
      tempStabilityPct: 0,
      avgFusedConfidence: 0,
    });
    expect(score).toBe(0);
  });

  it('weights components per the formula (35/30/20/15)', () => {
    expect(
      computeHealthScore({ uptimePct: 1, anomalyRate: 1, tempStabilityPct: 0, avgFusedConfidence: 0 })
        .score
    ).toBe(35);
    expect(
      computeHealthScore({ uptimePct: 0, anomalyRate: 0, tempStabilityPct: 0, avgFusedConfidence: 0 })
        .score
    ).toBe(30);
    expect(
      computeHealthScore({ uptimePct: 0, anomalyRate: 1, tempStabilityPct: 1, avgFusedConfidence: 0 })
        .score
    ).toBe(20);
    expect(
      computeHealthScore({ uptimePct: 0, anomalyRate: 1, tempStabilityPct: 0, avgFusedConfidence: 1 })
        .score
    ).toBe(15);
  });

  it('clamps out-of-range inputs', () => {
    const { score } = computeHealthScore({
      uptimePct: 2,
      anomalyRate: -1,
      tempStabilityPct: 5,
      avgFusedConfidence: 3,
    });
    expect(score).toBe(100);
  });

  it('exposes a component breakdown that sums to the score', () => {
    const result = computeHealthScore({
      uptimePct: 0.9,
      anomalyRate: 0.1,
      tempStabilityPct: 0.8,
      avgFusedConfidence: 0.85,
    });
    const sum =
      result.components.uptime +
      result.components.anomalies +
      result.components.temperature +
      result.components.confidence;
    expect(Math.abs(sum - result.score)).toBeLessThanOrEqual(2); // rounding tolerance
  });
});

describe('healthBand', () => {
  it('maps scores to status bands', () => {
    expect(healthBand(95)).toBe('healthy');
    expect(healthBand(80)).toBe('healthy');
    expect(healthBand(79)).toBe('warning');
    expect(healthBand(60)).toBe('warning');
    expect(healthBand(59)).toBe('critical');
  });
});
