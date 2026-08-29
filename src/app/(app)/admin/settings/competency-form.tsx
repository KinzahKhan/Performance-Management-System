"use client";

import { useActionState } from "react";
import { addCompetencyAction, type ActionState } from "@/actions/settings";

const initialState: ActionState = {};

export default function CompetencyForm() {
  const [state, formAction, pending] = useActionState(addCompetencyAction, initialState);

  return (
    <form action={formAction} className="flex items-end gap-3">
      <div className="flex-1">
        <label className="block text-xs text-slate-500 mb-1">New competency</label>
        <input name="name" required className="input" placeholder="e.g. Innovation" />
      </div>
      <button type="submit" disabled={pending} className="btn-secondary">
        {pending ? "Adding…" : "Add"}
      </button>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
