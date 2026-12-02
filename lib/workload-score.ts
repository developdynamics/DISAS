type Level = "low" | "medium" | "high";

const LEVEL_POINTS: Record<Level, number> = { low: 1, medium: 3, high: 5 };

/**
 * Concept note §4.1 — Workload Scoring System.
 * An output's score = complexity + stakeholder intensity + delivery urgency + activity count.
 * A consultant's total workload = sum of scores of every output they own or support.
 */
export function scoreOutput(input: {
  complexity: Level;
  stakeholderIntensity: Level;
  deliveryUrgency: Level;
  activityCount: number;
}): number {
  return (
    LEVEL_POINTS[input.complexity] +
    LEVEL_POINTS[input.stakeholderIntensity] +
    LEVEL_POINTS[input.deliveryUrgency] +
    input.activityCount
  );
}

export type WorkloadStatus = "low_load" | "balanced" | "high_load" | "overwhelmed";

// Thresholds are configurable per-org; these are sane defaults pending DD's own
// calibration once real output data is loaded (see design doc §5, "Open Calibration Items").
export function workloadStatus(totalScore: number): WorkloadStatus {
  if (totalScore <= 8) return "low_load";
  if (totalScore <= 20) return "balanced";
  if (totalScore <= 32) return "high_load";
  return "overwhelmed";
}
