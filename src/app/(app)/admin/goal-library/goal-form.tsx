"use client";

import { useActionState } from "react";
import { createLibraryGoalAction, type ActionState } from "@/actions/goal-library";

const initialState: ActionState = {};

export default function GoalForm({ departments }: { departments: string[] }) {
  const [state, formAction, pending] = useActionState(createLibraryGoalAction, initialState);

  return (
    <form action={formAction} className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Title</label>
          <input name="title" required className="input" placeholder="e.g. Reduce escaped defects by 20%" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Department (optional — blank = all)</label>
          <input name="department" list="dept-options" className="input" placeholder="e.g. Engineering" />
          <datalist id="dept-options">
            {departments.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </div>
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1">Description (optional)</label>
        <textarea name="description" rows={2} className="input" />
      </div>
      <div className="max-w-[220px]">
        <label className="block text-xs text-slate-500 mb-1">Suggested weight (2-20, optional)</label>
        <input name="suggestedWeight" type="number" min={2} max={20} className="input" />
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Adding…" : "Add to library"}
        </button>
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.success && <p className="text-sm text-green-600">{state.success}</p>}
      </div>
    </form>
  );
}
