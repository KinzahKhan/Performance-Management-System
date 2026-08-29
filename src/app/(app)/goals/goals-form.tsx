"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  addKpiAction,
  updateKpiAction,
  deleteKpiAction,
  submitGoalsAction,
  carryForwardGoalsAction,
  type GoalFormState,
} from "@/actions/goals";

type Kpi = {
  id: number;
  title: string;
  description: string | null;
  weight: number;
  status: string;
  lmComment: string | null;
  lifecycleStatus: "ONGOING" | "COMPLETED";
  startDate: string | null;
  targetDate: string | null;
};

type LibraryGoal = {
  id: number;
  title: string;
  description: string | null;
  suggestedWeight: number | null;
};

const initialState: GoalFormState = {};

export default function GoalsForm({
  cycleId,
  cycleName,
  pool,
  minWeight,
  maxWeight,
  kpis,
  library,
}: {
  cycleId: number;
  cycleName: string;
  pool: number;
  minWeight: number;
  maxWeight: number;
  kpis: Kpi[];
  library: LibraryGoal[];
}) {
  const [state, formAction, pending] = useActionState(addKpiAction, initialState);
  const [submitState, setSubmitState] = useState<GoalFormState>({});
  const [isPending, startTransition] = useTransition();
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [carryState, setCarryState] = useState<GoalFormState>({});
  const [carryPending, startCarryTransition] = useTransition();

  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const weightRef = useRef<HTMLInputElement>(null);
  const addFormRef = useRef<HTMLDivElement>(null);

  const sum = kpis.reduce((a, k) => a + k.weight, 0);
  // Locked while awaiting review or once approved; a rejected/reverted set
  // comes back to the employee as editable, along with the LM's remark.
  const locked = kpis.some((k) => k.status === "SUBMITTED" || k.status === "APPROVED");
  const approved = kpis.length > 0 && kpis.every((k) => k.status === "APPROVED");
  const needsRevision = !locked && kpis.some((k) => k.status === "REJECTED" || k.status === "REVERTED");
  const decisionRemark = needsRevision ? kpis.find((k) => k.lmComment)?.lmComment ?? null : null;
  const decisionKind = kpis.find((k) => k.status === "REJECTED")
    ? "rejected"
    : kpis.find((k) => k.status === "REVERTED")
    ? "sent back for revision"
    : null;
  const remaining = pool - sum;

  const filteredLibrary = library.filter((l) =>
    `${l.title} ${l.description ?? ""}`.toLowerCase().includes(libraryQuery.toLowerCase())
  );

  function useLibraryGoal(item: LibraryGoal) {
    if (titleRef.current) titleRef.current.value = item.title;
    if (descriptionRef.current) descriptionRef.current.value = item.description ?? "";
    if (weightRef.current && item.suggestedWeight) {
      weightRef.current.value = String(Math.min(item.suggestedWeight, Math.max(remaining, minWeight)));
    }
    setLibraryOpen(false);
    addFormRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    weightRef.current?.focus();
  }

  return (
    <div className="space-y-6">
      {needsRevision && (
        <div className="card border-amber-300 bg-amber-50 text-sm text-amber-900">
          <p className="font-medium mb-1">
            Your goals were {decisionKind} — please make changes and resubmit.
          </p>
          {decisionRemark && <p>&ldquo;{decisionRemark}&rdquo;</p>}
        </div>
      )}

      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <p className="font-medium">{cycleName} — Your KPIs</p>
          <span className={`badge ${sum > 0 ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-700"}`}>
            {kpis.length} goal{kpis.length === 1 ? "" : "s"}, weighted {sum > 0 ? sum : "—"} — auto-scaled to {pool}
          </span>
        </div>

        {kpis.length === 0 ? (
          <p className="text-sm text-slate-500">No KPIs added yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {kpis.map((k) => (
              <KpiListItem
                key={k.id}
                kpi={k}
                locked={locked}
                minWeight={minWeight}
                maxWeight={maxWeight}
                isPending={isPending}
                onDelete={() => startTransition(() => deleteKpiAction(k.id))}
              />
            ))}
          </ul>
        )}
      </div>

      {!locked && (
        <div className="card">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-medium">Carrying over from last quarter?</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Optional — pull forward any ongoing (not-yet-completed) goals from your last cycle instead of
                retyping them. You can still add brand-new goals either way.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary shrink-0"
              disabled={carryPending}
              onClick={() =>
                startCarryTransition(async () => {
                  const res = await carryForwardGoalsAction();
                  setCarryState(res);
                })
              }
            >
              {carryPending ? "Checking…" : "Carry forward ongoing goals"}
            </button>
          </div>
          {carryState.error && <p className="text-sm text-red-600 mt-2">{carryState.error}</p>}
          {carryState.success && <p className="text-sm text-green-600 mt-2">{carryState.success}</p>}
        </div>
      )}

      {!locked && library.length > 0 && (
        <div className="card">
          <button
            type="button"
            className="flex items-center justify-between w-full"
            onClick={() => setLibraryOpen((o) => !o)}
          >
            <span className="font-medium">Goal library — pick a starting point</span>
            <span className="text-xs text-slate-500">{libraryOpen ? "Hide ▲" : `Browse ${library.length} goals ▾`}</span>
          </button>
          {libraryOpen && (
            <div className="mt-3 space-y-3">
              <input
                className="input"
                placeholder="Search the goal library…"
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
              />
              <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {filteredLibrary.map((item) => (
                  <li key={item.id} className="py-2.5 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium">{item.title}</p>
                      {item.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{item.description}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      className="text-xs text-blue-700 underline shrink-0"
                      onClick={() => useLibraryGoal(item)}
                    >
                      Use this
                    </button>
                  </li>
                ))}
                {filteredLibrary.length === 0 && (
                  <li className="py-3 text-sm text-slate-500">No matches.</li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}

      {!locked && (
        <div className="card" ref={addFormRef}>
          <p className="font-medium mb-3">Add a KPI</p>
          <form action={formAction} className="space-y-3">
            <input type="hidden" name="cycleId" value={cycleId} />
            <div>
              <label className="block text-sm font-medium mb-1">Title</label>
              <input ref={titleRef} name="title" required className="input" placeholder="e.g. Reduce churn by 10%" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Description (optional)</label>
              <textarea ref={descriptionRef} name="description" className="input" rows={2} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Weight</label>
              <input
                ref={weightRef}
                name="weight"
                type="number"
                min={minWeight}
                max={maxWeight}
                required
                className="input"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">Start date (optional)</label>
                <input name="startDate" type="date" className="input" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Target date (optional)</label>
                <input name="targetDate" type="date" className="input" />
              </div>
            </div>
            {state.error && <p className="text-sm text-red-600">{state.error}</p>}
            {state.success && <p className="text-sm text-green-600">{state.success}</p>}
            <button type="submit" disabled={pending} className="btn-secondary">
              {pending ? "Adding…" : "Add KPI"}
            </button>
          </form>
        </div>
      )}

      {!locked && (
        <div className="flex items-center gap-3">
          <button
            className="btn-primary"
            disabled={sum <= 0 || isPending}
            onClick={() =>
              startTransition(async () => {
                const res = await submitGoalsAction();
                setSubmitState(res);
              })
            }
          >
            {needsRevision ? "Resubmit goals for the quarter" : "Submit goals for the quarter"}
          </button>
          {sum <= 0 && (
            <p className="text-xs text-slate-500">Add at least one KPI before you can submit.</p>
          )}
        </div>
      )}
      {submitState.error && <p className="text-sm text-red-600">{submitState.error}</p>}
      {submitState.success && <p className="text-sm text-green-600">{submitState.success}</p>}
      {locked && (
        <p className="text-sm text-green-700">
          {approved
            ? "Your goals have been approved for this cycle."
            : "Your goals have been submitted and are awaiting approval."}
        </p>
      )}
    </div>
  );
}

function KpiListItem({
  kpi,
  locked,
  minWeight,
  maxWeight,
  isPending,
  onDelete,
}: {
  kpi: Kpi;
  locked: boolean;
  minWeight: number;
  maxWeight: number;
  isPending: boolean;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [state, formAction, pending] = useActionState(updateKpiAction, initialState);

  useEffect(() => {
    if (state.success) setEditing(false);
  }, [state.success]);

  if (editing) {
    return (
      <li className="py-3">
        <form
          action={(fd) => {
            formAction(fd);
          }}
          className="space-y-2"
        >
          <input type="hidden" name="kpiId" value={kpi.id} />
          <input name="title" defaultValue={kpi.title} required className="input" placeholder="Title" />
          <textarea name="description" defaultValue={kpi.description ?? ""} className="input" rows={2} placeholder="Description (optional)" />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Start date</label>
              <input name="startDate" type="date" defaultValue={kpi.startDate ?? ""} className="input" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Target date</label>
              <input name="targetDate" type="date" defaultValue={kpi.targetDate ?? ""} className="input" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <input
              name="weight"
              type="number"
              min={minWeight}
              max={maxWeight}
              defaultValue={kpi.weight}
              required
              className="input w-28"
            />
            <button type="submit" disabled={pending} className="btn-primary">
              {pending ? "Saving…" : "Save"}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
          {state.error && <p className="text-sm text-red-600">{state.error}</p>}
          {state.success && <p className="text-sm text-green-600">{state.success}</p>}
        </form>
      </li>
    );
  }

  return (
    <li className="py-3 flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-medium">{kpi.title}</p>
        {kpi.description && <p className="text-xs text-slate-500 mt-0.5">{kpi.description}</p>}
        {(kpi.startDate || kpi.targetDate) && (
          <p className="text-xs text-slate-400 mt-0.5">
            {kpi.startDate ?? "—"} → {kpi.targetDate ?? "—"}
          </p>
        )}
        <div className="flex items-center gap-1.5 mt-1">
          <span className="badge bg-slate-100 text-slate-600">{kpi.status}</span>
          {kpi.lifecycleStatus === "COMPLETED" && (
            <span className="badge bg-green-100 text-green-800">Completed</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <span className="text-sm font-medium">weight {kpi.weight}</span>
        {!locked && (
          <>
            <button className="text-xs text-blue-700 underline" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button className="text-xs text-red-600 underline" onClick={onDelete} disabled={isPending}>
              Remove
            </button>
          </>
        )}
      </div>
    </li>
  );
}
