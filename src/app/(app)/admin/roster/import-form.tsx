"use client";

import { useActionState } from "react";
import { importRosterAction, type ActionState } from "@/actions/roster";

const initialState: ActionState = {};

export default function ImportForm() {
  const [state, formAction, pending] = useActionState(importRosterAction, initialState);

  return (
    <form action={formAction} className="flex items-center gap-3">
      <input type="file" name="file" accept=".csv" required className="text-sm" />
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Importing…" : "Import CSV"}
      </button>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600">{state.success}</p>}
    </form>
  );
}
