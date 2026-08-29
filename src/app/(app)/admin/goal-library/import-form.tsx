"use client";

import { useActionState } from "react";
import { bulkImportLibraryGoalsAction, type ActionState } from "@/actions/goal-library";

const initialState: ActionState = {};

export default function LibraryImportForm() {
  const [state, formAction, pending] = useActionState(bulkImportLibraryGoalsAction, initialState);

  return (
    <form action={formAction} className="space-y-2">
      <div className="flex items-center gap-3">
        <input type="file" name="file" accept=".csv" required className="text-sm" />
        <button type="submit" disabled={pending} className="btn-secondary">
          {pending ? "Importing…" : "Bulk upload CSV"}
        </button>
      </div>
      <p className="text-xs text-slate-400">Columns: title, description, department, suggestedWeight (all but title are optional).</p>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600">{state.success}</p>}
    </form>
  );
}
