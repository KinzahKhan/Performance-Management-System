"use client";

import { useActionState } from "react";
import { createBandAction, type ActionState } from "@/actions/increment-bands";

const initialState: ActionState = {};

export default function BandForm() {
  const [state, formAction, pending] = useActionState(createBandAction, initialState);
  const currentYear = new Date().getFullYear();

  return (
    <form action={formAction} className="grid sm:grid-cols-5 gap-3 items-end">
      <div>
        <label className="block text-xs text-slate-500 mb-1">Label</label>
        <input name="label" required className="input" placeholder="e.g. Outstanding" />
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1">Min score</label>
        <input name="minScore" type="number" step="0.01" required className="input" />
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1">Max score</label>
        <input name="maxScore" type="number" step="0.01" required className="input" />
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1">Increment %</label>
        <input name="incrementPct" type="number" step="0.1" required className="input" />
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1">Effective year</label>
        <input name="effectiveYear" type="number" defaultValue={currentYear} required className="input" />
      </div>
      <div className="sm:col-span-5 flex items-center gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Adding…" : "Add band"}
        </button>
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.success && <p className="text-sm text-green-600">{state.success}</p>}
      </div>
    </form>
  );
}
