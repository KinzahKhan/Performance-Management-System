"use client";

import { useActionState } from "react";
import { updateCycleDatesAction, type ActionState } from "@/actions/cycles";

const initialState: ActionState = {};

const FIELDS: { key: string; label: string }[] = [
  { key: "goalSettingStart", label: "Goal Setting — Start" },
  { key: "goalSettingEnd", label: "Goal Setting — End" },
  { key: "selfAppraisalStart", label: "Self-Appraisal — Start" },
  { key: "selfAppraisalEnd", label: "Self-Appraisal — End" },
  { key: "managerAssessmentStart", label: "Manager Assessment — Start" },
  { key: "managerAssessmentEnd", label: "Manager Assessment — End" },
  { key: "hodAssessmentStart", label: "HOD Assessment — Start" },
  { key: "hodAssessmentEnd", label: "HOD Assessment — End" },
];

type CycleDates = { id: number } & { [key: string]: string | number | null };

export default function DateForm({ cycle }: { cycle: CycleDates }) {
  const [state, formAction, pending] = useActionState(updateCycleDatesAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="cycleId" value={cycle.id} />
      <div className="grid sm:grid-cols-2 gap-4">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <label className="block text-xs text-slate-500 mb-1">{f.label}</label>
            <input
              type="date"
              name={f.key}
              defaultValue={cycle[f.key] ?? ""}
              className="input"
            />
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
        <label className="block text-xs font-medium text-blue-900 mb-1">
          Eligibility cutoff — join date on/before
        </label>
        <p className="text-xs text-blue-800 mb-2">
          Only employees who joined on or before this date participate in this cycle
          (goal setting, appraisals, and reminders). Leave blank to include everyone.
        </p>
        <input
          type="date"
          name="eligibilityJoinCutoff"
          defaultValue={cycle["eligibilityJoinCutoff"] ?? ""}
          className="input max-w-xs"
        />
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600">{state.success}</p>}
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Saving…" : "Save timeline"}
      </button>
    </form>
  );
}
