"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Avatar } from "./avatar";

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-slate-100 text-slate-600",
  IN_PROGRESS: "bg-amber-100 text-amber-800",
  SUBMITTED: "bg-emerald-100 text-emerald-800",
};

export type StatusColumn = { label: string; status: string };
export type StatusRow = {
  id: number;
  name: string;
  title: string;
  avatarUrl?: string | null;
  columns: StatusColumn[];
  state: "action" | "waiting" | "done";
  action: { label: string; href: string } | null;
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "action", label: "Needs your action" },
  { key: "waiting", label: "Waiting" },
  { key: "done", label: "Completed" },
] as const;

export function EmployeeStatusList({ rows }: { rows: StatusRow[] }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");

  const counts = useMemo(
    () => ({
      all: rows.length,
      action: rows.filter((r) => r.state === "action").length,
      waiting: rows.filter((r) => r.state === "waiting").length,
      done: rows.filter((r) => r.state === "done").length,
    }),
    [rows]
  );

  const filtered = useMemo(() => {
    return rows
      .filter((r) => filter === "all" || r.state === filter)
      .filter((r) => !search || `${r.name} ${r.title}`.toLowerCase().includes(search.toLowerCase()));
  }, [rows, filter, search]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 pb-0">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`text-sm px-3 py-2 -mb-px border-b-2 transition-colors whitespace-nowrap ${
              filter === f.key
                ? "border-[#0138f0] text-[#0138f0] font-medium"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {f.label} <span className="text-xs text-slate-400">{counts[f.key]}</span>
          </button>
        ))}
      </div>

      <div className="relative">
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          width="15"
          height="15"
          viewBox="0 0 15 15"
          fill="none"
        >
          <circle cx="6.5" cy="6.5" r="5" stroke="currentColor" strokeWidth="1.3" />
          <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
        <input
          className="input pl-9"
          placeholder="Search by name or title…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div
        className="overflow-hidden"
        style={{
          background: "white",
          border: "1px solid var(--border)",
          borderRadius: "1.25rem",
          boxShadow: "0 1px 2px rgba(10,10,15,.03), 0 12px 28px -18px rgba(10,10,15,.12)",
        }}
      >
        {filtered.length === 0 ? (
          <p className="text-sm text-slate-500 p-5">No one matches this filter.</p>
        ) : (
          <ul>
            {filtered.map((r) => {
              return (
                <li key={r.id} className="border-b border-slate-100 last:border-0">
                  <div className="flex items-center gap-4 px-5 py-3.5 hover:bg-[#fafaff] transition-colors">
                    <Avatar name={r.name} avatarUrl={r.avatarUrl} size={9} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm truncate">{r.name}</p>
                      <p className="text-xs text-slate-500 truncate">{r.title}</p>
                    </div>
                    <div className="hidden sm:flex items-center gap-6 shrink-0">
                      {r.columns.map((c) => (
                        <div key={c.label} className="text-center w-28">
                          <p className="text-[10px] uppercase tracking-wide text-slate-400 mb-1">{c.label}</p>
                          <span className={`badge ${STATUS_STYLE[c.status] ?? STATUS_STYLE.PENDING}`}>
                            {c.status.replace("_", " ")}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="w-24 text-right shrink-0">
                      {r.action && (
                        <Link
                          href={r.action.href}
                          className="text-sm font-medium text-[#0138f0] hover:text-[#0129c2] underline-offset-2 hover:underline"
                        >
                          {r.action.label}
                        </Link>
                      )}
                    </div>
                  </div>
                  <div className="flex sm:hidden items-center gap-3 px-5 pb-3 -mt-2 pl-[4.25rem]">
                    {r.columns.map((c) => (
                      <span key={c.label} className={`badge ${STATUS_STYLE[c.status] ?? STATUS_STYLE.PENDING}`}>
                        {c.label}: {c.status.replace("_", " ")}
                      </span>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <p className="text-xs text-slate-500">
        {filtered.length} of {rows.length}
      </p>
    </div>
  );
}
