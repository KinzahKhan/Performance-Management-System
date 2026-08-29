"use client";

import { Fragment, useMemo, useState } from "react";
import FinalizeForm from "./finalize-form";

export type Row = {
  id: number;
  employeeId: number;
  employeeName: string;
  title: string;
  department: string;
  managerName: string;
  year: number;
  averageScore: number | null;
  lmIncrementRecommendationPct: number | null;
  lmBonusRecommendationPct: number | null;
  lmPromotionRecommended: boolean | null;
  lmPromotionTitle: string | null;
  lmComment: string | null;
  systemSuggestedIncrementPct: number | null;
  systemSuggestedBonusPct: number | null;
  founderFinalIncrementPct: number | null;
  founderFinalBonusPct: number | null;
  founderPromotionDecision: string | null;
  status: string;
  pncComment: string | null;
  pncCommentByName: string | null;
  pncCommentAt: string | null;
  founderComment: string | null;
};

const STATUS_COLOR: Record<string, string> = {
  AWAITING_QUARTERS: "bg-slate-100 text-slate-600",
  PENDING_LM: "bg-amber-100 text-amber-800",
  PENDING_FOUNDER: "bg-blue-100 text-blue-800",
  FINALIZED: "bg-green-100 text-green-800",
};

export default function SummaryTable({
  rows,
  departments,
  isFounder,
}: {
  rows: Row[];
  departments: string[];
  isFounder: boolean;
}) {
  const [dept, setDept] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [minScore, setMinScore] = useState("");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (dept !== "ALL" && r.department !== dept) return false;
      if (status !== "ALL" && r.status !== status) return false;
      if (minScore && (r.averageScore ?? 0) < Number(minScore)) return false;
      if (search && !`${r.employeeName} ${r.title} ${r.managerName}`.toLowerCase().includes(search.toLowerCase()))
        return false;
      return true;
    });
  }, [rows, dept, status, minScore, search]);

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Department</label>
          <select className="input" value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="ALL">All</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Status</label>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="ALL">All</option>
            <option value="PENDING_LM">Pending LM</option>
            <option value="PENDING_FOUNDER">Pending Founder</option>
            <option value="FINALIZED">Finalized</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Min avg score</label>
          <input className="input w-28" type="number" value={minScore} onChange={(e) => setMinScore(e.target.value)} />
        </div>
        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs text-slate-500 mb-1">Search</label>
          <input
            className="input"
            placeholder="Name, title, manager…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <p className="text-xs text-slate-500 ml-auto">{filtered.length} of {rows.length}</p>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-700 border-b border-slate-200">
              <th className="py-2 font-semibold">Employee</th>
              <th className="py-2 font-semibold">Dept</th>
              <th className="py-2 font-semibold">Manager</th>
              <th className="py-2 font-semibold">Year</th>
              <th className="py-2 font-semibold">Avg Score</th>
              <th className="py-2 font-semibold">Sys Incr %</th>
              <th className="py-2 font-semibold">LM Incr %</th>
              <th className="py-2 font-semibold">Sys Bonus %</th>
              <th className="py-2 font-semibold">LM Bonus %</th>
              <th className="py-2 font-semibold">Promotion?</th>
              <th className="py-2 font-semibold">Final Incr %</th>
              <th className="py-2 font-semibold">Final Bonus %</th>
              <th className="py-2 font-semibold">Status</th>
              <th className="py-2 font-semibold"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <Fragment key={r.id}>
                <tr className="border-b border-slate-50 last:border-0">
                  <td className="py-2">
                    <p className="font-medium">{r.employeeName}</p>
                    <p className="text-xs text-slate-500">{r.title}</p>
                  </td>
                  <td className="py-2">{r.department}</td>
                  <td className="py-2">{r.managerName}</td>
                  <td className="py-2">{r.year}</td>
                  <td className="py-2 font-medium">{r.averageScore ?? "—"}</td>
                  <td className="py-2">{r.systemSuggestedIncrementPct ?? "—"}%</td>
                  <td className="py-2">{r.lmIncrementRecommendationPct ?? "—"}%</td>
                  <td className="py-2">{r.systemSuggestedBonusPct ?? "—"}%</td>
                  <td className="py-2">{r.lmBonusRecommendationPct ?? "—"}%</td>
                  <td className="py-2">
                    {r.lmPromotionRecommended ? (
                      <span className="badge bg-purple-100 text-purple-800">{r.lmPromotionTitle || "Yes"}</span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-2 font-medium">{r.founderFinalIncrementPct ?? "—"}%</td>
                  <td className="py-2 font-medium">{r.founderFinalBonusPct ?? "—"}%</td>
                  <td className="py-2">
                    <span className={`badge ${STATUS_COLOR[r.status]}`}>{r.status.replace("_", " ")}</span>
                  </td>
                  <td className="py-2 text-right">
                    {(r.status === "PENDING_FOUNDER" || r.status === "FINALIZED") && (
                      <button
                        className="text-sm underline underline-offset-2"
                        onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                      >
                        {expanded === r.id
                          ? "Close"
                          : r.status === "FINALIZED"
                          ? "View"
                          : isFounder
                          ? "Decide →"
                          : "Review →"}
                      </button>
                    )}
                  </td>
                </tr>
                {expanded === r.id && (
                  <tr>
                    <td colSpan={14} className="pb-4">
                      <FinalizeForm
                        reviewId={r.id}
                        defaultIncrement={r.lmIncrementRecommendationPct ?? r.systemSuggestedIncrementPct}
                        defaultBonus={r.lmBonusRecommendationPct ?? r.systemSuggestedBonusPct}
                        usedLmRecommendation={r.lmIncrementRecommendationPct != null}
                        lmPromotionRecommended={r.lmPromotionRecommended}
                        lmPromotionTitle={r.lmPromotionTitle}
                        lmComment={r.lmComment}
                        finalized={r.status === "FINALIZED"}
                        canFinalize={isFounder}
                        finalIncrementPct={r.founderFinalIncrementPct}
                        finalBonusPct={r.founderFinalBonusPct}
                        finalPromotionDecision={r.founderPromotionDecision}
                        pncComment={r.pncComment}
                        pncCommentByName={r.pncCommentByName}
                        pncCommentAt={r.pncCommentAt}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
