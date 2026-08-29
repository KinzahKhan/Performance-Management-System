"use client";

import { useActionState, useState } from "react";
import { decideKpisAction, type GoalFormState, type GoalDecision } from "@/actions/goals";

type Employee = {
  id: number;
  name: string;
  kpis: { id: number; title: string; weight: number }[];
};

const DECISIONS: { key: GoalDecision; label: string; className: string }[] = [
  { key: "APPROVED", label: "Approve", className: "btn-primary" },
  { key: "REVERTED", label: "Revert", className: "btn-secondary" },
  { key: "REJECTED", label: "Reject", className: "bg-red-600 text-white hover:bg-red-700 rounded-lg px-4 py-2 text-sm font-medium" },
];

const initialState: GoalFormState = {};

export default function GoalApprovalPanel({ cycleId, employees }: { cycleId: number; employees: Employee[] }) {
  return (
    <ul className="space-y-3">
      {employees.map((e) => (
        <EmployeeGoalDecision key={e.id} cycleId={cycleId} employee={e} />
      ))}
    </ul>
  );
}

function EmployeeGoalDecision({ cycleId, employee }: { cycleId: number; employee: Employee }) {
  const [state, formAction, pending] = useActionState(decideKpisAction, initialState);
  const [remark, setRemark] = useState("");
  const [chosen, setChosen] = useState<GoalDecision | null>(null);
  const total = employee.kpis.reduce((a, k) => a + k.weight, 0);

  return (
    <li className="bg-white rounded-lg p-3 border border-amber-200">
      <div className="mb-2">
        <p className="text-sm font-medium">{employee.name}</p>
        <p className="text-xs text-slate-500">
          {employee.kpis
            .map((k) => `${k.title} (${total > 0 ? Math.round((k.weight / total) * 100) : 0}%)`)
            .join(", ")}{" "}
          — relative weights, auto-scaled to the full KPI score
        </p>
      </div>
      <form action={formAction} className="space-y-2">
        <input type="hidden" name="employeeId" value={employee.id} />
        <input type="hidden" name="cycleId" value={cycleId} />
        <input type="hidden" name="decision" value={chosen ?? ""} />
        <textarea
          className="input"
          rows={2}
          placeholder="Remark (required for any decision)…"
          name="remark"
          value={remark}
          onChange={(ev) => setRemark(ev.target.value)}
        />
        <div className="flex items-center gap-2 flex-wrap">
          {DECISIONS.map((d) => (
            <button
              key={d.key}
              type="submit"
              className={d.className}
              disabled={pending || !remark.trim()}
              onClick={() => setChosen(d.key)}
              title={!remark.trim() ? "Add a remark first" : undefined}
            >
              {pending && chosen === d.key ? "Saving…" : d.label}
            </button>
          ))}
        </div>
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.success && <p className="text-sm text-green-600">{state.success}</p>}
      </form>
    </li>
  );
}
