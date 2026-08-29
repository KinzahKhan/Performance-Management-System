import { Avatar } from "@/components/avatar";
import type { Step, StepState } from "@/components/request-status-path";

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
};

export type GoalTrail = {
  id: number;
  title: string;
  weight: number;
  status: string;
  lifecycleStatus: "ONGOING" | "COMPLETED";
  lmComment: string | null;
  self: { rating: number | null; comment: string | null } | null;
  manager: { rating: number | null; comment: string | null } | null;
  hod: { rating: number | null; comment: string | null } | null;
};

export type TeamMemberTrail = {
  id: number;
  name: string;
  title: string;
  avatarUrl?: string | null;
  steps: Step[];
  currentLabel: string;
  urgent: boolean;
  goals: GoalTrail[];
  overallRemarks: { self: string | null; manager: string | null; hod: string | null };
  score: { kpiScore: number | null; competencyScore: number | null; finalScore: number | null; status: string; published: boolean } | null;
};

/**
 * The manager-facing counterpart to "My Requests" — every team member's
 * cycle status, goals (with weight %), and the full self/manager/HOD comment
 * + rating trail, all on one pane. Collapsed to a glanceable row per person;
 * expand a row (plain <details>, no client JS needed) for the complete trail
 * instead of hopping across Team Reviews / HOD Sign-off / Founder Summary.
 */
export function TeamRequestsPanel({
  cycleName,
  members,
}: {
  cycleName: string;
  members: TeamMemberTrail[];
}) {
  const urgentCount = members.filter((m) => m.urgent).length;

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-1">
        <div>
          <p className="font-semibold text-base">My Team&apos;s Requests</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Approval status, comments, and the full appraisal trail for everyone reporting up to you.
          </p>
        </div>
        <span className="text-xs text-slate-500 shrink-0 ml-3">{cycleName}</span>
      </div>

      {urgentCount > 0 && (
        <p className="text-xs mt-3" style={{ color: "#b45309" }}>
          <span
            style={{
              display: "inline-block",
              width: 6,
              height: 6,
              borderRadius: 9999,
              background: "#f59e0b",
              marginRight: 6,
            }}
          />
          {urgentCount} {urgentCount === 1 ? "person is" : "people are"} behind the cycle&apos;s current stage
        </p>
      )}

      <div className="mt-4 space-y-2" style={{ maxHeight: 560, overflowY: "auto" }}>
        {members.map((m) => (
          <MemberRow key={m.id} member={m} />
        ))}
      </div>
    </div>
  );
}

function MemberRow({ member }: { member: TeamMemberTrail }) {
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
        <div className="hidden sm:block text-xs text-right shrink-0 w-32" style={{ color: member.urgent ? "#b45309" : "#64748b" }}>
          {member.currentLabel}
        </div>
        <svg
          className="shrink-0 chevron"
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
        >
          <path d="M5 3l4 4-4 4" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>

      <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #f1f5f9" }}>
        {member.goals.length === 0 ? (
          <p className="text-xs text-slate-500">No goals set for this cycle yet.</p>
        ) : (
          <div className="space-y-3">
            {member.goals.map((g) => (
              <GoalTrailCard key={g.id} goal={g} />
            ))}
          </div>
        )}

        {(member.overallRemarks.self || member.overallRemarks.manager || member.overallRemarks.hod) && (
          <div className="mt-3 pt-3 space-y-2" style={{ borderTop: "1px solid #f1f5f9" }}>
            <p className="text-xs font-medium text-slate-500">Overall remarks</p>
            {member.overallRemarks.self && (
              <p className="text-xs text-slate-600">
                <strong className="font-medium">Self:</strong> {member.overallRemarks.self}
              </p>
            )}
            {member.overallRemarks.manager && (
              <p className="text-xs text-slate-600">
                <strong className="font-medium">Manager:</strong> {member.overallRemarks.manager}
              </p>
            )}
            {member.overallRemarks.hod && (
              <p className="text-xs text-slate-600">
                <strong className="font-medium">HOD:</strong> {member.overallRemarks.hod}
              </p>
            )}
          </div>
        )}

        {member.score && (
          <div
            className="flex items-center gap-4 mt-3 pt-3 text-xs"
            style={{ borderTop: "1px solid #f1f5f9", color: "#334155" }}
          >
            <span>
              KPI score: <strong>{member.score.kpiScore ?? "—"}/80</strong>
            </span>
            <span>
              Competency: <strong>{member.score.competencyScore ?? "—"}/20</strong>
            </span>
            <span>
              Final: <strong>{member.score.finalScore ?? "—"}/100</strong>
            </span>
            {member.score.status === "FINALIZED" && (
              <span style={{ color: member.score.published ? "#059669" : "#b45309" }}>
                {member.score.published ? "Published" : "Awaiting publish"}
              </span>
            )}
          </div>
        )}
      </div>
    </details>
  );
}

function GoalTrailCard({ goal }: { goal: GoalTrail }) {
  const pill = STATUS_PILL[goal.status] ?? STATUS_PILL.DRAFT;
  return (
    <div style={{ background: "#f8fafc", borderRadius: 10, padding: "10px 12px" }}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium">{goal.title}</p>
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
          <span
            className="text-[10px] font-medium px-2 py-0.5 rounded-full"
            style={{ background: pill.bg, color: pill.fg }}
          >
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
