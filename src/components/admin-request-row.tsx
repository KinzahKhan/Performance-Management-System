"use client";

import { useActionState, useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import type { Step, StepState } from "@/components/request-status-path";
import {
  adminRewriteKpiAction,
  adminDeleteKpiAction,
  adminSkipStageAction,
  adminRevertGoalsAction,
  adminRevertStageAction,
  adminDeleteEvaluationAction,
  adminDeleteGoalsAction,
  type ActionState,
} from "@/actions/admin-requests";

const DOT_COLOR: Record<StepState, string> = {
  done: "#0138f0",
  current: "#0138f0",
  attention: "#f59e0b",
  upcoming: "#e2e8f0",
};

const STATUS_PILL: Record<string, { bg: string; fg: string; label: string }> = {
  DRAFT: { bg: "#f1f5f9", fg: "#64748b", label: "Draft" },
  SUBMITTED: { bg: "#eef2ff", fg: "#0138f0", label: "Submitted" },
  APPROVED: { bg: "#ecfdf5", fg: "#059669", label: "Approved" },
  REJECTED: { bg: "#fef2f2", fg: "#dc2626", label: "Rejected" },
  REVERTED: { bg: "#fffbeb", fg: "#b45309", label: "Sent back" },
  PENDING: { bg: "#f1f5f9", fg: "#64748b", label: "Pending" },
};

const emptyState: ActionState = {};

export type AdminGoal = {
  id: number;
  title: string;
  description: string | null;
  weight: number;
  status: string;
  lifecycleStatus: "ONGOING" | "COMPLETED";
  lmComment: string | null;
  startDate: string | null;
  targetDate: string | null;
  self: { rating: number | null; comment: string | null } | null;
  manager: { rating: number | null; comment: string | null } | null;
  hod: { rating: number | null; comment: string | null } | null;
};

export type AdminMemberTrail = {
  id: number;
  name: string;
  title: string;
  avatarUrl?: string | null;
  steps: Step[];
  currentLabel: string;
  urgent: boolean;
  goals: AdminGoal[];
  stages: { self: string | null; manager: string | null; hod: string | null };
  overallRemarks: { self: string | null; manager: string | null; hod: string | null };
  score: {
    kpiScore: number | null;
    competencyScore: number | null;
    finalScore: number | null;
    status: string;
    published: boolean;
  } | null;
};

export function AdminRequestRow({
  member,
  cycleId,
  canOverrideGoals,
  canOverrideEvaluations,
}: {
  member: AdminMemberTrail;
  cycleId: number;
  canOverrideGoals: boolean;
  canOverrideEvaluations: boolean;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <details
      className="details-row"
      style={{
        border: "1px solid #e2e8f0",
        borderRadius: 12,
        padding: "10px 12px",
        background: member.urgent ? "#fffbeb" : "#ffffff",
      }}
    >
      <summary style={{ cursor: "pointer" }} className="flex items-center gap-3">
        <Avatar name={member.name} avatarUrl={member.avatarUrl} size={9} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate">{member.name}</p>
          <p className="text-xs text-slate-500 truncate">{member.title}</p>
        </div>
        <MiniStepper steps={member.steps} />
        <div
          className="hidden sm:block text-xs text-right shrink-0 w-32"
          style={{ color: member.urgent ? "#b45309" : "#64748b" }}
        >
          {member.currentLabel}
        </div>
        <svg className="shrink-0 chevron" width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M5 3l4 4-4 4" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>

      <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #f1f5f9" }} className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-medium text-slate-500">Goals</p>
            {member.goals.length > 0 && canOverrideGoals && (
              <RevertGoalsControl employeeId={member.id} cycleId={cycleId} />
            )}
          </div>
          {member.goals.length === 0 ? (
            <p className="text-xs text-slate-500">No goals set for this cycle.</p>
          ) : (
            <div className="space-y-2">
              {member.goals.map((g) => (
                <AdminGoalCard key={g.id} goal={g} canOverrideGoals={canOverrideGoals} />
              ))}
            </div>
          )}
        </div>

        <div className="grid sm:grid-cols-3 gap-2">
          <StageControl
            label="Self-Appraisal"
            status={member.stages.self}
            remark={member.overallRemarks.self}
            employeeId={member.id}
            cycleId={cycleId}
            stage="SELF"
            canOverrideEvaluations={canOverrideEvaluations}
          />
          <StageControl
            label="Manager Review"
            status={member.stages.manager}
            remark={member.overallRemarks.manager}
            employeeId={member.id}
            cycleId={cycleId}
            stage="MANAGER"
            fillHref={`/appraisal/team/${member.id}?cycle=${cycleId}`}
            canOverrideEvaluations={canOverrideEvaluations}
          />
          <StageControl
            label="HOD Review"
            status={member.stages.hod}
            remark={member.overallRemarks.hod}
            employeeId={member.id}
            cycleId={cycleId}
            stage="HOD"
            fillHref={`/appraisal/hod/${member.id}?cycle=${cycleId}`}
            canOverrideEvaluations={canOverrideEvaluations}
          />
        </div>

        {member.score && (
          <div className="flex items-center gap-4 text-xs" style={{ color: "#334155" }}>
            <span>
              KPI: <strong>{member.score.kpiScore ?? "—"}/80</strong>
            </span>
            <span>
              Competency: <strong>{member.score.competencyScore ?? "—"}/20</strong>
            </span>
            <span>
              Final: <strong>{member.score.finalScore ?? "—"}/100</strong>
            </span>
          </div>
        )}

        {(canOverrideGoals || canOverrideEvaluations) && (
          <div className="flex flex-wrap items-center gap-4 pt-2" style={{ borderTop: "1px solid #f1f5f9" }}>
            {canOverrideGoals && (
              <button
                className="text-xs text-red-600 underline disabled:opacity-50"
                disabled={pending || member.goals.length === 0}
                onClick={() => {
                  if (
                    !confirm(
                      `Delete ALL of ${member.name}'s goals for this cycle and let them start goal-setting over? This also wipes any evaluation progress tied to them. This can't be undone.`
                    )
                  )
                    return;
                  startTransition(() => adminDeleteGoalsAction(cycleId, member.id));
                }}
              >
                Delete goals &amp; reinitiate
              </button>
            )}
            {canOverrideEvaluations && (
              <button
                className="text-xs text-red-600 underline disabled:opacity-50"
                disabled={pending}
                onClick={() => {
                  if (
                    !confirm(
                      `Delete ${member.name}'s self/manager/HOD evaluation for this cycle and let it restart from Self-Appraisal? Approved goals stay as they are. This can't be undone.`
                    )
                  )
                    return;
                  startTransition(() => adminDeleteEvaluationAction(cycleId, member.id));
                }}
              >
                Delete evaluation &amp; reinitiate
              </button>
            )}
          </div>
        )}
      </div>
    </details>
  );
}

function AdminGoalCard({ goal, canOverrideGoals }: { goal: AdminGoal; canOverrideGoals: boolean }) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [state, formAction, formPending] = useActionState(adminRewriteKpiAction, emptyState);
  const pill = STATUS_PILL[goal.status] ?? STATUS_PILL.DRAFT;

  if (editing) {
    return (
      <div style={{ background: "#f8fafc", borderRadius: 10, padding: "10px 12px" }}>
        <form action={formAction} className="space-y-2">
          <input type="hidden" name="kpiId" value={goal.id} />
          <input name="title" defaultValue={goal.title} required className="input" placeholder="Title" />
          <textarea
            name="description"
            defaultValue={goal.description ?? ""}
            className="input"
            rows={2}
            placeholder="Description"
          />
          <div className="grid grid-cols-2 gap-2">
            <input name="startDate" type="date" defaultValue={goal.startDate ?? ""} className="input" />
            <input name="targetDate" type="date" defaultValue={goal.targetDate ?? ""} className="input" />
          </div>
          <div className="flex items-center gap-2">
            <input
              name="weight"
              type="number"
              min={2}
              max={20}
              defaultValue={goal.weight}
              required
              className="input w-24"
            />
            <button type="submit" disabled={formPending} className="btn-primary">
              {formPending ? "Saving…" : "Save"}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
          {state.error && <p className="text-xs text-red-600">{state.error}</p>}
        </form>
      </div>
    );
  }

  return (
    <div style={{ background: "#f8fafc", borderRadius: 10, padding: "10px 12px" }}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{goal.title}</p>
          {goal.description && <p className="text-xs text-slate-500 mt-0.5">{goal.description}</p>}
          {(goal.startDate || goal.targetDate) && (
            <p className="text-xs text-slate-400 mt-0.5">
              {goal.startDate ?? "—"} → {goal.targetDate ?? "—"}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-slate-500">{goal.weight}%</span>
          {goal.lifecycleStatus === "COMPLETED" && (
            <span
              className="text-[10px] font-medium px-2 py-0.5 rounded-full"
              style={{ background: "#ecfdf5", color: "#059669" }}
            >
              Completed
            </span>
          )}
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: pill.bg, color: pill.fg }}>
            {pill.label}
          </span>
        </div>
      </div>
      {goal.lmComment && (
        <p className="text-xs text-slate-500 mt-1">
          <strong className="font-medium">LM decision note:</strong> {goal.lmComment}
        </p>
      )}
      {(goal.self || goal.manager || goal.hod) && (
        <div className="grid sm:grid-cols-3 gap-2 mt-2">
          <TrailCell label="Self" entry={goal.self} />
          <TrailCell label="Manager" entry={goal.manager} />
          <TrailCell label="HOD" entry={goal.hod} />
        </div>
      )}
      {canOverrideGoals && (
        <div className="flex items-center gap-3 mt-2">
          <button className="text-xs text-blue-700 underline" onClick={() => setEditing(true)}>
            Rewrite
          </button>
          <button
            className="text-xs text-red-600 underline"
            disabled={pending}
            onClick={() => {
              if (!confirm(`Delete "${goal.title}"? This can't be undone.`)) return;
              startTransition(() => adminDeleteKpiAction(goal.id));
            }}
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

function TrailCell({ label, entry }: { label: string; entry: { rating: number | null; comment: string | null } | null }) {
  if (!entry || (entry.rating == null && !entry.comment)) {
    return (
      <div className="text-xs" style={{ color: "#cbd5e1" }}>
        {label}: —
      </div>
    );
  }
  return (
    <div className="text-xs">
      <span className="font-medium">{label}</span>
      {entry.rating != null && <span style={{ color: "#0138f0" }}> · {entry.rating}%</span>}
      {entry.comment && <p className="text-slate-500 mt-0.5">{entry.comment}</p>}
    </div>
  );
}

function RevertGoalsControl({ employeeId, cycleId }: { employeeId: number; cycleId: number }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(adminRevertGoalsAction, emptyState);

  if (!open) {
    return (
      <button className="text-xs text-amber-700 underline" onClick={() => setOpen(true)}>
        Revert goals
      </button>
    );
  }
  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="employeeId" value={employeeId} />
      <input type="hidden" name="cycleId" value={cycleId} />
      <input name="remark" required placeholder="Reason (required)" className="input text-xs" style={{ width: 200 }} />
      <button type="submit" disabled={pending} className="text-xs text-amber-700 underline">
        {pending ? "…" : "Confirm"}
      </button>
      <button type="button" className="text-xs text-slate-400 underline" onClick={() => setOpen(false)}>
        Cancel
      </button>
      {state.error && <span className="text-xs text-red-600">{state.error}</span>}
    </form>
  );
}

function StageControl({
  label,
  status,
  remark,
  employeeId,
  cycleId,
  stage,
  fillHref,
  canOverrideEvaluations,
}: {
  label: string;
  status: string | null;
  remark: string | null;
  employeeId: number;
  cycleId: number;
  stage: "SELF" | "MANAGER" | "HOD";
  fillHref?: string;
  canOverrideEvaluations: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [revertOpen, setRevertOpen] = useState(false);
  const [state, formAction, revertPending] = useActionState(adminRevertStageAction, emptyState);
  const pill = STATUS_PILL[status ?? "PENDING"] ?? STATUS_PILL.PENDING;

  return (
    <div style={{ background: "#f8fafc", borderRadius: 10, padding: "10px 12px" }}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium">{label}</p>
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: pill.bg, color: pill.fg }}>
          {pill.label}
        </span>
      </div>
      {remark && <p className="text-xs text-slate-500 mt-1">{remark}</p>}
      <div className="flex flex-wrap items-center gap-2 mt-2">
        {fillHref && canOverrideEvaluations && (
          <a href={fillHref} className="text-xs text-blue-700 underline">
            Fill on behalf
          </a>
        )}
        {status !== "SUBMITTED" && canOverrideEvaluations && (
          <button
            className="text-xs text-slate-500 underline"
            disabled={pending}
            onClick={() => startTransition(() => adminSkipStageAction(cycleId, employeeId, stage))}
          >
            Skip
          </button>
        )}
        {status === "SUBMITTED" && !revertOpen && canOverrideEvaluations && (
          <button className="text-xs text-amber-700 underline" onClick={() => setRevertOpen(true)}>
            Revert
          </button>
        )}
      </div>
      {revertOpen && canOverrideEvaluations && (
        <form action={formAction} className="flex items-center gap-2 mt-2">
          <input type="hidden" name="employeeId" value={employeeId} />
          <input type="hidden" name="cycleId" value={cycleId} />
          <input type="hidden" name="stage" value={stage} />
          <input name="remark" required placeholder="Reason" className="input text-xs" style={{ width: 140 }} />
          <button type="submit" disabled={revertPending} className="text-xs text-amber-700 underline">
            {revertPending ? "…" : "Confirm"}
          </button>
          <button type="button" className="text-xs text-slate-400 underline" onClick={() => setRevertOpen(false)}>
            Cancel
          </button>
        </form>
      )}
      {state.error && <p className="text-xs text-red-600 mt-1">{state.error}</p>}
    </div>
  );
}

function MiniStepper({ steps }: { steps: Step[] }) {
  return (
    <div className="hidden md:flex items-center shrink-0" style={{ gap: 3 }}>
      {steps.map((s, i) => (
        <span key={s.key} className="flex items-center" style={{ gap: 3 }}>
          <span
            title={`${s.label}: ${s.state}`}
            style={{
              width: 9,
              height: 9,
              borderRadius: 9999,
              background: DOT_COLOR[s.state],
              display: "inline-block",
              boxShadow: s.state === "attention" ? "0 0 0 2px rgba(245,158,11,.2)" : undefined,
            }}
          />
          {i < steps.length - 1 && <span style={{ width: 10, height: 1, background: "#e2e8f0", display: "inline-block" }} />}
        </span>
      ))}
    </div>
  );
}
