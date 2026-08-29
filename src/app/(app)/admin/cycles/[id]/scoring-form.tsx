"use client";

import { useActionState } from "react";
import { updateCycleScoringAction, type ActionState } from "@/actions/cycles";

const initialState: ActionState = {};

export default function ScoringForm({
  cycleId,
  kpiWeightPool,
  competencyWeightPool,
  minKpiWeight,
  maxKpiWeight,
}: {
  cycleId: number;
  kpiWeightPool: number;
  competencyWeightPool: number;
  minKpiWeight: number;
  maxKpiWeight: number;
}) {
  const [state, formAction, pending] = useActionState(updateCycleScoringAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="cycleId" value={cycleId} />
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-slate-500 mb-1">KPI weight pool (total points from goals)</label>
          <input
            type="number"
            name="kpiWeightPool"
            min={1}
            defaultValue={kpiWeightPool}
            className="input"
            required
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Competency weight pool (behavioral points)</label>
          <input
            type="number"
            name="competencyWeightPool"
            min={1}
            defaultValue={competencyWeightPool}
            className="input"
            required
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Min weight per individual KPI</label>
          <input
            type="number"
            name="minKpiWeight"
            min={1}
            defaultValue={minKpiWeight}
            className="input"
            required
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Max weight per individual KPI</label>
          <input
            type="number"
            name="maxKpiWeight"
            min={1}
            defaultValue={maxKpiWeight}
            className="input"
            required
          />
        </div>
      </div>
      <p className="text-xs text-slate-500">
        These control the range employees can assign to a single KPI, and the totals their KPI
        weights (and competency score) must add up to for this cycle. Changes only apply to this
        cycle going forward.
      </p>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600">{state.success}</p>}
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Saving…" : "Save scoring rules"}
      </button>
    </form>
  );
}
