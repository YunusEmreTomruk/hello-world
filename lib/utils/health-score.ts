/**
 * Machine Health Score — composite 0–100 score shown on the fleet map.
 * Formula (per CLAUDE.md):
 *   (uptime_pct * 0.35) + ((1 - anomaly_rate) * 0.30)
 *   + (temp_stability_pct * 0.20) + (avg_fused_confidence * 0.15)
 * All inputs are ratios in [0, 1]; output is rounded to an integer 0–100.
 */

export interface HealthScoreInputs {
  uptimePct: number;
  anomalyRate: number;
  tempStabilityPct: number;
  avgFusedConfidence: number;
}

export interface HealthScoreBreakdown {
  score: number;
  components: {
    uptime: number;
    anomalies: number;
    temperature: number;
    confidence: number;
  };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function computeHealthScore(inputs: HealthScoreInputs): HealthScoreBreakdown {
  const uptime = clamp01(inputs.uptimePct) * 0.35;
  const anomalies = (1 - clamp01(inputs.anomalyRate)) * 0.3;
  const temperature = clamp01(inputs.tempStabilityPct) * 0.2;
  const confidence = clamp01(inputs.avgFusedConfidence) * 0.15;

  const score = Math.round((uptime + anomalies + temperature + confidence) * 100);
  return {
    score,
    components: {
      uptime: Math.round(uptime * 100),
      anomalies: Math.round(anomalies * 100),
      temperature: Math.round(temperature * 100),
      confidence: Math.round(confidence * 100),
    },
  };
}

export function healthBand(score: number): 'healthy' | 'warning' | 'critical' {
  if (score >= 80) return 'healthy';
  if (score >= 60) return 'warning';
  return 'critical';
}
