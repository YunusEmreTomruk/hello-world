/**
 * Confidence fusion — mirrors the algorithm running on the edge device.
 * Kept in the app for display, anomaly explanations, and tests.
 */

export const YOLO_WEIGHT = 0.6;
export const SPATIAL_WEIGHT = 0.4;
export const AUTO_CHARGE_THRESHOLD = 0.75;
export const REVIEW_THRESHOLD = 0.5;
export const SPATIAL_TOLERANCE_PX = 50;

export type ChargeDecision = 'auto_charge' | 'flag_for_review' | 'hold_charge';

export function fuseConfidence(yoloConfidence: number, spatialConfidence: number): number {
  return yoloConfidence * YOLO_WEIGHT + spatialConfidence * SPATIAL_WEIGHT;
}

export function spatialConfidence(yPx: number, yMinPx: number, yMaxPx: number): number {
  if (yPx >= yMinPx && yPx <= yMaxPx) return 1.0;
  if (yPx >= yMinPx - SPATIAL_TOLERANCE_PX && yPx <= yMaxPx + SPATIAL_TOLERANCE_PX) return 0.6;
  return 0.0;
}

export function chargeDecision(fusedConfidence: number): ChargeDecision {
  if (fusedConfidence >= AUTO_CHARGE_THRESHOLD) return 'auto_charge';
  if (fusedConfidence >= REVIEW_THRESHOLD) return 'flag_for_review';
  return 'hold_charge';
}

/** Confidence band used for color coding: green ≥0.75, amber 0.50–0.74, red <0.50. */
export function confidenceBand(fused: number): 'healthy' | 'warning' | 'critical' {
  if (fused >= AUTO_CHARGE_THRESHOLD) return 'healthy';
  if (fused >= REVIEW_THRESHOLD) return 'warning';
  return 'critical';
}
