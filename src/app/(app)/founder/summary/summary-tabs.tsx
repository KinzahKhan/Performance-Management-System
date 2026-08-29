"use client";

import { useMemo, useState } from "react";
import SummaryTable, { type Row } from "./summary-table";

const TABS = [
  { key: "decisions", label: "Decisions" },
  { key: "remarks", label: "Remarks" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function SummaryTabs({
  rows,
  departments,
  isFounder,
}: {
  rows: Row[];
  departments: string[];
  isFounder: boolean;
}) {
  const [tab, setTab] = useState<TabKey>("decisions");
  const remarkCount = useMemo(
    () => rows.filter((r) => r.lmComment || r.pncComment || r.founderComment).length,
    [rows]
  );

  return (
    <div className="space-y-4">
      <div className="flex gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`text-sm px-4 py-2 -mb-px border-b-2 transition-colors ${
              tab === t.key
                ? "border-[#0138f0] text-[#0138f0] font-medium"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
            {t.key === "remarks" && remarkCount > 0 && (
              <span className="ml-1.5 text-xs text-slate-400">({remarkCount})</span>
            )}
          </button>
        ))}
      </div>

      {tab === "decisions" ? (
        <SummaryTable rows={rows} departments={departments} isFounder={isFounder} />
      ) : (
        <RemarksView rows={rows} departments={departments} />
      )}
    </div>
  );
}

function RemarksView({ rows, departments }: { rows: Row[]; departments: string[] }) {
  const [dept, setDept] = useState("ALL");
  const [search, setSearch] = useState("");

  const withRemarks = useMemo(() => {
    return rows
      .filter((r) => r.lmComment || r.pncComment || r.founderComment)
      .filter((r) => dept === "ALL" || r.department === dept)
      .filter(
        (r) =>
          !search ||
          `${r.employeeName} ${r.title} ${r.managerName}`.toLowerCase().includes(search.toLowerCase())
      );
  }, [rows, dept, search]);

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
        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs text-slate-500 mb-1">Search</label>
          <input
            className="input"
            placeholder="Name, title, manager…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <p className="text-xs text-slate-500 ml-auto">{withRemarks.length} of {rows.length}</p>
      </div>

      {withRemarks.length === 0 ? (
        <div className="card text-sm text-slate-500">
          No remarks yet — line manager, People &amp; Culture, and founder comments left on a review
          will show up here.
        </div>
      ) : (
        <div className="space-y-3">
          {withRemarks.map((r) => (
            <div key={r.id} className="card relative overflow-hidden">
              <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-blue-600 to-blue-400" />
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <p className="font-medium">{r.employeeName}</p>
                  <p className="text-xs text-slate-500">
                    {r.title} · {r.department} · {r.year}
                  </p>
                </div>
                <span className="text-xs text-slate-500 shrink-0">Avg score {r.averageScore ?? "—"}</span>
              </div>
              <div className="space-y-2">
                {r.lmComment && (
                  <RemarkRow badge="Line Manager" badgeClass="bg-slate-100 text-slate-700" text={r.lmComment} />
                )}
                {r.pncComment && (
                  <RemarkRow
                    badge="People & Culture"
                    badgeClass="bg-amber-100 text-amber-800"
                    text={r.pncComment}
                    by={r.pncCommentByName}
                    at={r.pncCommentAt}
                  />
                )}
                {r.founderComment && (
                  <RemarkRow badge="Founder" badgeClass="bg-[#eef2ff] text-[#0138f0]" text={r.founderComment} />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RemarkRow({
  badge,
  badgeClass,
  text,
  by,
  at,
}: {
  badge: string;
  badgeClass: string;
  text: string;
  by?: string | null;
  at?: string | null;
}) {
  return (
    <div className="text-sm bg-slate-50 rounded-lg p-3">
      <span className={`badge ${badgeClass} mb-1.5`}>{badge}</span>
      <p className="text-slate-700 mt-1">{text}</p>
      {(by || at) && (
        <p className="text-[11px] text-slate-400 mt-1">
          {by ? `— ${by}` : ""}
          {at ? `${by ? ", " : "— "}${new Date(at).toLocaleString()}` : ""}
        </p>
      )}
    </div>
  );
}
