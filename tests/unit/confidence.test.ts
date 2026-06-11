import { describe, expect, it } from 'vitest';
import {
  chargeDecision,
  confidenceBand,
  fuseConfidence,
  spatialConfidence,
} from '@/lib/utils/confidence';

describe('fuseConfidence', () => {
  it('weights YOLO 60% and spatial 40%', () => {
    expect(fuseConfidence(1, 0)).toBeCloseTo(0.6);
    expect(fuseConfidence(0, 1)).toBeCloseTo(0.4);
    expect(fuseConfidence(0.9, 1.0)).toBeCloseTo(0.94);
  });
});

describe('spatialConfidence', () => {
  it('returns 1.0 inside the slot bounds', () => {
    expect(spatialConfidence(150, 100, 200)).toBe(1.0);
  });
  it('returns 0.6 within the ±50px tolerance band', () => {
    expect(spatialConfidence(60, 100, 200)).toBe(0.6);
    expect(spatialConfidence(249, 100, 200)).toBe(0.6);
  });
  it('returns 0.0 on the wrong shelf', () => {
    expect(spatialConfidence(400, 100, 200)).toBe(0.0);
  });
});

describe('chargeDecision', () => {
  it('auto-charges at >= 0.75', () => {
    expect(chargeDecision(0.75)).toBe('auto_charge');
    expect(chargeDecision(0.99)).toBe('auto_charge');
  });
  it('flags for review between 0.50 and 0.74', () => {
    expect(chargeDecision(0.5)).toBe('flag_for_review');
    expect(chargeDecision(0.74)).toBe('flag_for_review');
  });
  it('holds the charge below 0.50', () => {
    expect(chargeDecision(0.49)).toBe('hold_charge');
    expect(chargeDecision(0)).toBe('hold_charge');
  });
});

describe('confidenceBand', () => {
  it('matches the status color semantics', () => {
    expect(confidenceBand(0.8)).toBe('healthy');
    expect(confidenceBand(0.6)).toBe('warning');
    expect(confidenceBand(0.3)).toBe('critical');
  });
});
