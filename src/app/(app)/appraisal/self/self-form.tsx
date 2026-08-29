"use client";

import { useState, useTransition } from "react";
import { submitSelfAppraisalAction, type AppraisalFormState } from "@/actions/appraisal";

type KpiRow = {
  id: number;
  title: string;
  description: string | null;
  targetDescription: string | null;
  weight: number;
  lifecycleStatus: "ONGOING" | "COMPLETED";
  selfRating: number | null;
  selfComment: string;
};

const PERCENT_OPTIONS = [25, 50, 75, 100];

// Snap any existing rating (e.g. from before the dropdown was quarters-only)
// onto the nearest quarter mark, so the select always shows a real match.
function snapToQuarter(value: number) {
  return PERCENT_OPTIONS.reduce((closest, opt) =>
    Math.abs(opt - value) < Math.abs(closest - value) ? opt : closest
  );
}

function achievementColor(rating: number) {
  if (rating >= 80) return { bg: "#ecfdf5", fg: "#059669" };
  if (rating >= 50) return { bg: "#fffbeb", fg: "#b45309" };
  return { bg: "#fef2f2", fg: "#dc2626" };
}

export default function SelfAppraisalForm({
  cycleId,
  kpis,
  alreadySubmitted,
  closed,
  overallComment,
}: {
  cycleId: number;
  kpis: KpiRow[];
  alreadySubmitted: boolean;
  closed?: boolean;
  overallComment: string;
}) {
  const ongoing = kpis.filter((k) => k.lifecycleStatus !== "COMPLETED");
  const completed = kpis.filter((k) => k.lifecycleStatus === "COMPLETED");

  const [rows, setRows] = useState(
    ongoing.map((k) => ({
      kpiId: k.id,
      rating: k.selfRating != null ? snapToQuarter(k.selfRating) : 50,
      comment: k.selfComment,
      markComplete: false,
    }))
  );
  const [remarks, setRemarks] = useState(overallComment);
  const [state, setState] = useState<AppraisalFormState>({});
  const [pending, startTransition] = useTransition();
  const readOnly = alreadySubmitted || !!closed;

  return (
    <div className="space-y-4">
      {ongoing.length > 0 && (
        <div className="space-y-4">
          {ongoing.map((k, idx) => {
            const rating = rows[idx].rating;
            const color = achievementColor(rating);
            return (
              <div key={k.id} className="card relative overflow-hidden">
                <div
                  className="absolute top-0 left-0 h-1 w-full"
                  style={{ background: "linear-gradient(90deg, #0138f0, #60a5fa)" }}
                />
                <div className="flex items-start justify-between gap-3 mb-1">
                  <p className="text-sm font-semibold">{k.title}</p>
                  <span className="text-xs px-2 py-0.5 rounded-full shrink-0" style={{ background: "#f1f5f9", color: "#64748b" }}>
                    weight {k.weight}
                  </span>
                </div>
                {(k.description || k.targetDescription) && (
                  <div className="mb-3 space-y-0.5">
                    {k.description && <p className="text-xs text-slate-500">{k.description}</p>}
                    {k.targetDescription && (
                      <p className="text-xs text-slate-400">
                        <span className="font-medium text-slate-500">Target:</span> {k.targetDescription}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-500">Achievement</label>
                  <span
                    className="text-xs font-semibold px-2 py-0.5 rounded-full"
                    style={{ background: color.bg, color: color.fg }}
                  >
                    {rating}%
                  </span>
                </div>
                <select
                  className="input"
                  disabled={readOnly}
                  value={rating}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, rating: v } : r)));
                  }}
                >
                  {PERCENT_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}%
                    </option>
                  ))}
                </select>

                <textarea
                  className="input mt-2"
                  rows={2}
                  placeholder="Comments / evidence"
                  disabled={readOnly}
                  value={rows[idx].comment}
                  onChange={(e) => {
                    const v = e.target.value;
                    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, comment: v } : r)));
                  }}
                />

                {!readOnly && (
                  <label className="flex items-center gap-2 mt-3 text-xs text-slate-500">
                    <input
                      type="checkbox"
                      checked={rows[idx].markComplete}
                      onChange={(e) => {
                        const v = e.target.checked;
                        setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, markComplete: v } : r)));
                      }}
                    />
                    This goal is fully achieved — mark it complete (won&apos;t be re-rated in future quarters; this
                    rating still counts toward your score)
                  </label>
                )}
              </div>
            );
          })}
        </div>
      )}

      {completed.length > 0 && (
        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">Completed goals — locked, no action needed</p>
          <div className="space-y-2">
            {completed.map((k) => (
              <div
                key={k.id}
                className="flex items-center justify-between gap-3 rounded-xl px-4 py-3"
                style={{ background: "#f8fafc", border: "1px solid #f1f5f9" }}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{k.title}</p>
                  <p className="text-xs text-slate-400">weight {k.weight}</p>
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full shrink-0" style={{ background: "#ecfdf5", color: "#059669" }}>
                  {k.selfRating ?? "—"}% · Completed
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <p className="text-sm font-medium mb-2">Overall remarks</p>
        <textarea
          className="input"
          rows={3}
          placeholder="Anything you'd like your manager to know about this quarter overall..."
          disabled={readOnly}
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
        />
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600">{state.success}</p>}

      {alreadySubmitted ? (
        <p className="text-sm text-green-700">You&apos;ve submitted your self-appraisal for this cycle.</p>
      ) : closed ? (
        <p className="text-sm text-amber-800">
          The self-appraisal deadline has passed — this stage is closed and can no longer be submitted.
        </p>
      ) : (
        <button
          className="btn-primary"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await submitSelfAppraisalAction(
                cycleId,
                rows.map((r) => ({ kpiId: r.kpiId, rating: r.rating, comment: r.comment })),
                remarks,
                rows.filter((r) => r.markComplete).map((r) => r.kpiId)
              );
              setState(res);
            })
          }
        >
          {pending ? "Submitting…" : "Submit self-appraisal"}
        </button>
      )}
    </div>
  );
}
