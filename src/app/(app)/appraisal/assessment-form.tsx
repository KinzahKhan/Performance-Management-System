"use client";

import { useState, useTransition } from "react";
import {
  submitManagerAssessmentAction,
  submitHodAssessmentAction,
  type AppraisalFormState,
} from "@/actions/appraisal";
import ScoreCard from "@/components/score-card";

type KpiRow = {
  id: number;
  title: string;
  weight: number;
  selfRating: number | null;
  selfComment: string;
  // On the HOD stage this is the LM's own rating, shown as its own labeled
  // line (not just folded into the slider default) so the HOD can see both
  // the employee's self-rating and the LM's rating side by side.
  managerRating: number | null;
  managerComment: string;
  priorRating: number | null;
  priorComment: string;
};

type CompetencyRow = {
  id: number;
  name: string;
  managerRating: number | null;
  managerComment: string;
  priorRating: number | null;
  priorComment: string;
};

export default function AssessmentForm({
  stage,
  cycleId,
  employeeId,
  kpis,
  competencies,
  readOnly,
  kpiWeightPool,
  competencyWeightPool,
}: {
  stage: "MANAGER" | "HOD";
  cycleId: number;
  employeeId: number;
  kpis: KpiRow[];
  competencies: CompetencyRow[];
  readOnly: boolean;
  kpiWeightPool: number;
  competencyWeightPool: number;
}) {
  const [kpiRows, setKpiRows] = useState(
    kpis.map((k) => ({
      kpiId: k.id,
      rating: k.priorRating ?? k.selfRating ?? 80,
      comment: k.priorComment,
    }))
  );
  const [compRows, setCompRows] = useState(
    competencies.map((c) => ({ competencyId: c.id, rating: c.priorRating ?? 3, comment: c.priorComment }))
  );
  const [state, setState] = useState<AppraisalFormState>({});
  const [pending, startTransition] = useTransition();

  const submit = () =>
    startTransition(async () => {
      const action = stage === "MANAGER" ? submitManagerAssessmentAction : submitHodAssessmentAction;
      const res = await action(cycleId, employeeId, kpiRows, compRows);
      setState(res);
    });

  return (
    <div className="grid lg:grid-cols-[1fr_260px] gap-4 items-start">
    <div className="space-y-4">
      <p className="text-sm font-medium text-slate-700">KPI Achievement</p>
      {kpis.map((k, idx) => (
        <div key={k.id} className="card">
          <div className="flex items-center justify-between mb-1">
            <p className="text-sm font-medium">{k.title}</p>
            <span className="badge bg-slate-100 text-slate-600">weight {k.weight}</span>
          </div>
          {k.selfRating != null && (
            <p className="text-xs text-slate-500 mb-1">
              Self-rated: {k.selfRating}% — &ldquo;{k.selfComment || "no comment"}&rdquo;
            </p>
          )}
          {stage === "HOD" && k.managerRating != null && (
            <p className="text-xs text-slate-500 mb-2">
              LM-rated: {k.managerRating}% — &ldquo;{k.managerComment || "no comment"}&rdquo;
            </p>
          )}
          <label className="block text-xs text-slate-500 mb-1">Rating: {kpiRows[idx].rating}%</label>
          <input
            type="range"
            min={0}
            max={100}
            disabled={readOnly}
            value={kpiRows[idx].rating}
            onChange={(e) => {
              const v = Number(e.target.value);
              setKpiRows((prev) => prev.map((r, i) => (i === idx ? { ...r, rating: v } : r)));
            }}
            className="w-full"
          />
          <textarea
            className="input mt-2"
            rows={2}
            placeholder="Comments"
            disabled={readOnly}
            value={kpiRows[idx].comment}
            onChange={(e) => {
              const v = e.target.value;
              setKpiRows((prev) => prev.map((r, i) => (i === idx ? { ...r, comment: v } : r)));
            }}
          />
        </div>
      ))}

      <p className="text-sm font-medium text-slate-700 pt-2">Competency Assessment (0-5 scale)</p>
      {competencies.map((c, idx) => (
        <div key={c.id} className="card">
          <p className="text-sm font-medium mb-1">{c.name}</p>
          {stage === "HOD" && c.managerRating != null && (
            <p className="text-xs text-slate-500 mb-2">
              LM-rated: {c.managerRating} / 5 — &ldquo;{c.managerComment || "no comment"}&rdquo;
            </p>
          )}
          <label className="block text-xs text-slate-500 mb-1">Rating: {compRows[idx].rating} / 5</label>
          <input
            type="range"
            min={0}
            max={5}
            step={0.5}
            disabled={readOnly}
            value={compRows[idx].rating}
            onChange={(e) => {
              const v = Number(e.target.value);
              setCompRows((prev) => prev.map((r, i) => (i === idx ? { ...r, rating: v } : r)));
            }}
            className="w-full"
          />
          <textarea
            className="input mt-2"
            rows={2}
            placeholder="Comments"
            disabled={readOnly}
            value={compRows[idx].comment}
            onChange={(e) => {
              const v = e.target.value;
              setCompRows((prev) => prev.map((r, i) => (i === idx ? { ...r, comment: v } : r)));
            }}
          />
        </div>
      ))}

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600">{state.success}</p>}

      {!readOnly ? (
        <button className="btn-primary" disabled={pending} onClick={submit}>
          {pending ? "Submitting…" : stage === "MANAGER" ? "Submit manager assessment" : "Finalize HOD assessment"}
        </button>
      ) : (
        <p className="text-sm text-green-700">This assessment has already been submitted.</p>
      )}
    </div>
    <ScoreCard
      kpiRows={kpiRows.map((r, idx) => ({ weight: kpis[idx].weight, rating: r.rating }))}
      competencyRows={compRows.map((r) => ({ rating: r.rating }))}
      kpiWeightPool={kpiWeightPool}
      competencyWeightPool={competencyWeightPool}
    />
    </div>
  );
}
