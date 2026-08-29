"use client";

import { useMemo, useState } from "react";
import { REPORT_COLUMNS, DEFAULT_REPORT_COLUMNS, type ReportColumnKey } from "@/lib/report-columns";

type EmployeeOption = { id: number; name: string; department: string };

export default function ReportBuilder({
  cycleId,
  departments,
  employees,
}: {
  cycleId: number;
  departments: string[];
  employees: EmployeeOption[];
}) {
  const [selected, setSelected] = useState<Set<ReportColumnKey>>(new Set(DEFAULT_REPORT_COLUMNS));
  const [department, setDepartment] = useState("");
  const [employeeId, setEmployeeId] = useState("");

  const visibleEmployees = useMemo(
    () => (department ? employees.filter((e) => e.department === department) : employees),
    [employees, department]
  );

  function toggle(key: ReportColumnKey) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function setAll(on: boolean) {
    setSelected(on ? new Set(DEFAULT_REPORT_COLUMNS) : new Set());
  }

  const columnsParam = REPORT_COLUMNS.filter((c) => selected.has(c.key))
    .map((c) => c.key)
    .join(",");
  const params = new URLSearchParams({ cycleId: String(cycleId) });
  if (columnsParam) params.set("columns", columnsParam);
  if (department) params.set("department", department);
  if (employeeId) params.set("employeeId", employeeId);
  const href = `/api/reports/export?${params.toString()}`;
  const noColumnsSelected = selected.size === 0;

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-slate-500 block mb-1">Department</label>
          <select
            className="input"
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setEmployeeId("");
            }}
          >
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-slate-500 block mb-1">Employee</label>
          <select className="input" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <option value="">All employees</option>
            {visibleEmployees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-slate-500">Columns</label>
          <div className="flex items-center gap-3 text-xs">
            <button type="button" className="text-blue-700 underline" onClick={() => setAll(true)}>
              Select all
            </button>
            <button type="button" className="text-slate-500 underline" onClick={() => setAll(false)}>
              Clear
            </button>
          </div>
        </div>
        <div className="grid sm:grid-cols-3 gap-x-4 gap-y-1.5" style={{ maxHeight: 220, overflowY: "auto" }}>
          {REPORT_COLUMNS.map((c) => (
            <label key={c.key} className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={selected.has(c.key)} onChange={() => toggle(c.key)} />
              {c.label}
            </label>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 pt-2" style={{ borderTop: "1px solid #f1f5f9" }}>
        {noColumnsSelected ? (
          <span className="text-xs text-red-600">Pick at least one column.</span>
        ) : (
          <a href={href} className="btn-primary" download>
            Download CSV
          </a>
        )}
      </div>
    </div>
  );
}
