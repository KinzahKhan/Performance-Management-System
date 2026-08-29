"use client";

import { useActionState } from "react";
import { bulkUploadGoalsAction, type ActionState } from "@/actions/admin-requests";

const initialState: ActionState = {};

export default function BulkUploadForm({ cycleId }: { cycleId: number }) {
  const [state, formAction, pending] = useActionState(bulkUploadGoalsAction, initialState);
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="cycleId" value={cycleId} />
      <div className="flex items-center gap-3">
        <input type="file" name="file" accept=".csv" required className="text-sm" />
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Uploading…" : "Bulk upload CSV"}
        </button>
      </div>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600">{state.success}</p>}
    </form>
  );
}
