"use client";

import { computeKpiScore, computeCompetencyScore, computeFinalScore, scoreLabel } from "@/lib/scoring";

export default function ScoreCard({
  kpiRows,
  competencyRows,
  kpiWeightPool,
  competencyWeightPool,
}: {
  kpiRows: { weight: number; rating: number }[];
  competencyRows: { rating: number }[];
  kpiWeightPool: number;
  competencyWeightPool: number;
}) {
  const kpiScore = computeKpiScore(
    kpiRows.map((k) => ({ weight: k.weight, finalRating: k.rating })),
    kpiWeightPool
  );
  const competencyScore = computeCompetencyScore(
    competencyRows.map((c) => c.rating),
    competencyWeightPool
  );
  const finalScore = computeFinalScore(kpiScore, competencyScore);

  return (
    <div className="card bg-slate-50 sticky top-4">
      <p className="text-sm font-medium mb-3">Live scorecard</p>
      <div className="space-y-2 text-sm">
        <Row label={`KPI score (/${kpiWeightPool})`} value={kpiScore} />
        <Row label={`Competency score (/${competencyWeightPool})`} value={competencyScore} />
        <div className="border-t border-slate-200 pt-2 flex items-center justify-between">
          <span className="font-medium">Final score</span>
          <span className="font-semibold text-lg">{finalScore}/100</span>
        </div>
        <p className="text-xs text-slate-500">{scoreLabel(finalScore)}</p>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between text-slate-600">
      <span>{label}</span>
      <span className="font-medium text-slate-900">{value}</span>
    </div>
  );
}
