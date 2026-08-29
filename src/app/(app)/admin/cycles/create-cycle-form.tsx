"use client";

import { useActionState } from "react";
import { createCycleAction, type ActionState } from "@/actions/cycles";

const initialState: ActionState = {};

export default function CreateCycleForm() {
  const [state, formAction, pending] = useActionState(createCycleAction, initialState);
  const currentYear = new Date().getFullYear();

  return (
    <form action={formAction} className="flex items-end gap-3">
      <div>
        <label className="block text-xs text-slate-500 mb-1">Year</label>
        <input name="year" type="number" defaultValue={currentYear} required className="input w-28" />
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1">Quarter</label>
        <select name="quarter" required className="input w-24">
          <option value="1">Q1</option>
          <option value="2">Q2</option>
          <option value="3">Q3</option>
          <option value="4">Q4</option>
        </select>
      </div>
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Creating…" : "Create cycle"}
      </button>
      {state.error && <p className="text-sm text-red-600 ml-3">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600 ml-3">{state.success}</p>}
    </form>
  );
}
