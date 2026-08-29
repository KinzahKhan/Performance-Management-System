/**
 * Core scoring engine for the Performance Management module.
 *
 * Design (per company policy):
 *  - Employees define any number of KPIs per quarter. Each KPI carries a
 *    relative weight (2-20 by default) — a proportion against the employee's
 *    *other* KPIs, not a literal point count. There's no requirement that
 *    the weights add up to any particular total.
 *  - KPI achievement is rated 0-100% (finalRating) per KPI. The employee's
 *    KPI score for the quarter is the weighted-average achievement across
 *    all their KPIs (weighted by relative weight), scaled onto the cycle's
 *    kpiWeightPool (default 80) — so whatever raw numbers were used, and
 *    however many goals were set, the result always represents the full
 *    kpiWeightPool. Two goals weighted 1 and 2 scoring 100% and 50% land on
 *    the exact same final KPI score as goals weighted 10 and 20 scoring the
 *    same — only the *ratio* between weights matters, never the sum.
 *  - Competencies (behavioral component) are rated 0-5 by the manager/HOD
 *    and normalized to the competencyWeightPool (default 20).
 *  - Quarterly final score = kpiScore + competencyScore (out of 100).
 *  - Annual score = average of the 4 quarterly final scores.
 */

export const MIN_KPI_WEIGHT = 2;
export const MAX_KPI_WEIGHT = 20;
export const COMPETENCY_RATING_MAX = 5;

export type KpiForScoring = {
  weight: number;
  finalRating: number | null; // 0-100
};

/**
 * Validates individual KPI weights are within bounds. Weights are relative
 * (proportions against each other), so there's no "must sum to the pool"
 * check — just "add at least one KPI with a positive weight."
 */
export function validateKpiWeights(
  weights: number[],
  pool: number,
  minWeight: number = MIN_KPI_WEIGHT,
  maxWeight: number = MAX_KPI_WEIGHT
): { valid: boolean; sum: number; error?: string } {
  const sum = weights.reduce((a, b) => a + b, 0);
  for (const w of weights) {
    if (w < minWeight || w > maxWeight) {
      return {
        valid: false,
        sum,
        error: `Each KPI weight must be between ${minWeight} and ${maxWeight} (found ${w}).`,
      };
    }
  }
  if (sum <= 0) {
    return { valid: false, sum, error: "Add at least one KPI with a positive weight." };
  }
  return { valid: true, sum };
}

/**
 * Weighted-average achievement across all KPIs, scaled onto `pool`. Raw
 * weights only matter relative to each other (e.g. 10 & 20 behaves exactly
 * like 1 & 2) — whatever the employee entered always resolves to the full
 * `pool` once achievement is averaged in.
 */
export function computeKpiScore(kpis: KpiForScoring[], pool: number): number {
  const totalWeight = kpis.reduce((acc, k) => acc + k.weight, 0);
  if (totalWeight <= 0) return 0;
  const raw = kpis.reduce((acc, k) => {
    const rating = k.finalRating ?? 0;
    return acc + (k.weight * rating) / 100;
  }, 0);
  const normalized = (raw / totalWeight) * pool;
  return Math.round(normalized * 100) / 100;
}

export function computeCompetencyScore(
  ratings: number[],
  pool: number
): number {
  if (ratings.length === 0) return 0;
  const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
  const normalized = (avg / COMPETENCY_RATING_MAX) * pool;
  return Math.round(normalized * 100) / 100;
}

export function computeFinalScore(kpiScore: number, competencyScore: number) {
  return Math.round((kpiScore + competencyScore) * 100) / 100;
}

export function computeAnnualAverage(
  scores: (number | null | undefined)[]
): number | null {
  const valid = scores.filter((s): s is number => typeof s === "number");
  if (valid.length === 0) return null;
  const avg = valid.reduce((a, b) => a + b, 0) / valid.length;
  return Math.round(avg * 100) / 100;
}

export type IncrementBand = {
  minScore: number;
  maxScore: number;
  incrementPct: number;
  label: string;
};

export function suggestIncrementPct(
  averageScore: number,
  bands: IncrementBand[]
): { pct: number; band: IncrementBand } | null {
  const sorted = [...bands].sort((a, b) => a.minScore - b.minScore);
  for (const band of sorted) {
    if (averageScore >= band.minScore && averageScore <= band.maxScore) {
      return { pct: band.incrementPct, band };
    }
  }
  return null;
}

export type BonusBand = {
  minScore: number;
  maxScore: number;
  bonusPct: number;
  label: string;
};

/** Same score-range lookup as increment bands, against a separate bonus-% table. */
export function suggestBonusPct(
  averageScore: number,
  bands: BonusBand[]
): { pct: number; band: BonusBand } | null {
  const sorted = [...bands].sort((a, b) => a.minScore - b.minScore);
  for (const band of sorted) {
    if (averageScore >= band.minScore && averageScore <= band.maxScore) {
      return { pct: band.bonusPct, band };
    }
  }
  return null;
}

/** Rating scale label for quarterly/annual scores out of 100. */
export function scoreLabel(score: number): string {
  if (score >= 90) return "Outstanding";
  if (score >= 80) return "Exceeds Expectations";
  if (score >= 65) return "Meets Expectations";
  if (score >= 50) return "Needs Improvement";
  return "Unsatisfactory";
}
