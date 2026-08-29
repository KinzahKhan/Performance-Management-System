import { requireSession } from "@/lib/guard";
import {
  getCurrentCycles,
  getKpisForEmployeeCycle,
  getStage,
  getDirectReports,
  getDepartmentReports,
  getAllStages,
  getQuarterlyScore,
  getEmployee,
} from "@/lib/queries";
import Link from "next/link";
import { scoreLabel } from "@/lib/scoring";
import { db } from "@/db";
import { quarterlyScores, annualReviews, reviewCycles, employees, kpis, kpiScores } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { isEligibleForCycle } from "@/lib/eligibility";
import { ScoreTrendChart } from "@/components/score-trend-chart";
import { RequestStatusPath, type Step, type StepState } from "@/components/request-status-path";
import { Avatar } from "@/components/avatar";
import { TeamRequestsPanel, type TeamMemberTrail } from "@/components/team-requests-panel";

const STAGE_LABEL: Record<string, string> = {
  DRAFT: "Not yet open",
  GOAL_SETTING: "Goal Setting",
  SELF_APPRAISAL: "Self-Appraisal",
  MANAGER_ASSESSMENT: "Manager Assessment",
  HOD_ASSESSMENT: "HOD Assessment",
  COMPLETED: "Completed",
  CLOSED: "Closed",
};

export default async function DashboardPage() {
  const session = await requireSession();
  const cycles = await getCurrentCycles();
  const activeCycle = cycles[0] ?? null;

  const myActions: { label: string; href: string }[] = [];
  const eligibleForActiveCycle = activeCycle ? isEligibleForCycle(session, activeCycle) : true;
  const myKpis =
    activeCycle && eligibleForActiveCycle ? await getKpisForEmployeeCycle(session.id, activeCycle.id) : [];
  const mySelfStage =
    activeCycle && eligibleForActiveCycle ? await getStage(session.id, activeCycle.id, "SELF") : null;
  const myManagerStage =
    activeCycle && eligibleForActiveCycle ? await getStage(session.id, activeCycle.id, "MANAGER") : null;
  const myHodStage =
    activeCycle && eligibleForActiveCycle ? await getStage(session.id, activeCycle.id, "HOD") : null;
  const myActiveCycleScore =
    activeCycle && eligibleForActiveCycle ? await getQuarterlyScore(session.id, activeCycle.id) : null;
  const myManagerRecord = session.managerId ? await getEmployee(session.managerId) : null;
  const me = await getEmployee(session.id);
  const myHodRecord = session.hodId ? await getEmployee(session.hodId) : null;

  if (activeCycle && eligibleForActiveCycle) {
    if (activeCycle.status === "GOAL_SETTING") {
      const notYetSubmitted = myKpis.every((k) => k.status === "DRAFT");
      if (myKpis.length === 0 || notYetSubmitted) {
        myActions.push({
          label:
            myKpis.length === 0
              ? `Set your KPIs for ${activeCycle.name}`
              : `Submit your KPIs for ${activeCycle.name} (${myKpis.length} drafted)`,
          href: "/goals",
        });
      }
    }
    if (activeCycle.status === "SELF_APPRAISAL") {
      if (!mySelfStage || mySelfStage.status !== "SUBMITTED") {
        myActions.push({
          label: `Complete your self-appraisal for ${activeCycle.name}`,
          href: "/appraisal/self",
        });
      }
    }
  }

  // The cycle's own stage (set org-wide from the control panel) is the
  // authoritative "where are we now" — an individual can fall behind it
  // (didn't submit goals in time, say) or be caught up with it. Shared by
  // both "my request" and every team member's mini-stepper below.
  const STAGE_ORDER = ["GOAL_SETTING", "SELF_APPRAISAL", "MANAGER_ASSESSMENT", "HOD_ASSESSMENT", "COMPLETED"];
  const cycleStageIndex = activeCycle ? Math.max(0, STAGE_ORDER.indexOf(activeCycle.status)) : 0;

  // "Where your request stands" — a plain-language progress path so an
  // employee can always see which stage their current-cycle submission is
  // sitting at, and who it's currently waiting on.
  let requestSteps: Step[] = [];
  if (activeCycle && eligibleForActiveCycle) {
    const goalsNeedRevision = myKpis.some((k) => k.status === "REJECTED" || k.status === "REVERTED");
    const goalsSubmitted = myKpis.length > 0 && myKpis.some((k) => k.status !== "DRAFT");
    const goalsApproved = myKpis.length > 0 && myKpis.every((k) => k.status === "APPROVED");
    const selfDone = mySelfStage?.status === "SUBMITTED";
    const managerDone = myManagerStage?.status === "SUBMITTED";
    const hodDone = myHodStage?.status === "SUBMITTED";
    const finalized = myActiveCycleScore?.status === "FINALIZED";
    const doneFlags = [goalsSubmitted, selfDone, managerDone, hodDone, finalized];

    function stateFor(i: number): Step["state"] {
      if (doneFlags[i]) return "done";
      if (i < cycleStageIndex) return "attention"; // cycle has moved on without them
      if (i === cycleStageIndex) return "current";
      return "upcoming";
    }

    const goalsState: Step["state"] = goalsNeedRevision ? "attention" : goalsApproved ? "done" : stateFor(0);
    const selfState = stateFor(1);
    const managerState = stateFor(2);
    const hodState = stateFor(3);
    const finalState = stateFor(4);

    requestSteps = [
      {
        key: "goals",
        label: "Goals",
        sub: goalsNeedRevision
          ? "Needs your revision"
          : goalsApproved
          ? "Approved"
          : goalsSubmitted
          ? `With ${myManagerRecord?.name ?? "your manager"}`
          : goalsState === "attention"
          ? "Overdue — not submitted"
          : "Not submitted yet",
        state: goalsState,
      },
      {
        key: "self",
        label: "Self-Appraisal",
        sub: selfDone
          ? "Submitted"
          : selfState === "current"
          ? "Your turn"
          : selfState === "attention"
          ? "Overdue"
          : undefined,
        state: selfState,
      },
      {
        key: "manager",
        label: "Manager Review",
        sub: managerDone
          ? "Reviewed"
          : managerState === "current" || managerState === "attention"
          ? `With ${myManagerRecord?.name ?? "your manager"}`
          : undefined,
        state: managerState,
      },
      {
        key: "hod",
        label: "HOD Review",
        sub: hodDone
          ? "Signed off"
          : hodState === "current" || hodState === "attention"
          ? `With ${myHodRecord?.name ?? "your HOD"}`
          : undefined,
        state: hodState,
      },
      {
        key: "final",
        label: "Finalized",
        sub: finalized ? (myActiveCycleScore?.published ? "Score published" : "Awaiting publish") : undefined,
        state: finalState,
      },
    ];
  }

  let pendingReviewsCount = 0;
  if (activeCycle && (session.role === "LINE_MANAGER" || session.role === "HOD" || session.role === "HR_ADMIN" || session.role === "FOUNDER")) {
    const reports = await getDirectReports(session.id);
    const stages = await getAllStages(activeCycle.id);
    pendingReviewsCount = reports.filter((r) => {
      const s = stages.find((st) => st.employeeId === r.id && st.stage === "MANAGER");
      return !s || s.status !== "SUBMITTED";
    }).length;
  }

  let hodPendingCount = 0;
  if (activeCycle && (session.role === "HOD" || session.role === "FOUNDER")) {
    const reports = await getDepartmentReports(session.id);
    const stages = await getAllStages(activeCycle.id);
    hodPendingCount = reports.filter((r) => {
      const s = stages.find((st) => st.employeeId === r.id && st.stage === "HOD");
      return !s || s.status !== "SUBMITTED";
    }).length;
  }

  // "My Team's Requests" — everyone reporting up to this person (direct
  // reports as their line manager, department reports as their HOD; the
  // whole active roster for HR/Founder), with the complete goal + comment
  // trail so a manager can see approval status, comments, and percentages
  // for their whole team on one pane instead of hopping across pages.
  let teamMembersTrail: TeamMemberTrail[] = [];
  const teamRoles = ["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"];
  if (activeCycle && teamRoles.includes(session.role)) {
    let team: { id: number; name: string; title: string; avatarUrl: string | null }[] = [];
    if (session.role === "HR_ADMIN" || session.role === "FOUNDER") {
      team = (await db.select().from(employees).where(eq(employees.active, true))).filter(
        (e) => e.id !== session.id
      );
    } else {
      const direct = await getDirectReports(session.id);
      const dept = session.role === "HOD" ? await getDepartmentReports(session.id) : [];
      const byId = new Map<number, (typeof direct)[number]>();
      for (const e of [...direct, ...dept]) byId.set(e.id, e);
      team = [...byId.values()];
    }

    if (team.length > 0) {
      const teamIds = team.map((t) => t.id);
      const [teamKpis, teamStages, teamScores] = await Promise.all([
        db.select().from(kpis).where(and(eq(kpis.cycleId, activeCycle.id), inArray(kpis.employeeId, teamIds))),
        getAllStages(activeCycle.id),
        db
          .select()
          .from(quarterlyScores)
          .where(and(eq(quarterlyScores.cycleId, activeCycle.id), inArray(quarterlyScores.employeeId, teamIds))),
      ]);
      const kpiIds = teamKpis.map((k) => k.id);
      const teamKpiScores = kpiIds.length
        ? await db.select().from(kpiScores).where(inArray(kpiScores.kpiId, kpiIds))
        : [];
      const scoresByKpi = new Map(teamKpiScores.map((s) => [s.kpiId, s]));

      const CURRENT_LABEL: Record<StepState, string> = {
        done: "Done",
        current: "In progress",
        attention: "Overdue",
        upcoming: "Not started",
      };

      teamMembersTrail = team
        .map((member): TeamMemberTrail => {
          const memberKpis = teamKpis.filter((k) => k.employeeId === member.id);
          const selfStage = teamStages.find((s) => s.employeeId === member.id && s.stage === "SELF");
          const mgrStage = teamStages.find((s) => s.employeeId === member.id && s.stage === "MANAGER");
          const hodStage = teamStages.find((s) => s.employeeId === member.id && s.stage === "HOD");
          const score = teamScores.find((s) => s.employeeId === member.id) ?? null;

          const goalsNeedRevision = memberKpis.some((k) => k.status === "REJECTED" || k.status === "REVERTED");
          const goalsSubmitted = memberKpis.length > 0 && memberKpis.some((k) => k.status !== "DRAFT");
          const goalsApproved = memberKpis.length > 0 && memberKpis.every((k) => k.status === "APPROVED");
          const selfDone = selfStage?.status === "SUBMITTED";
          const managerDone = mgrStage?.status === "SUBMITTED";
          const hodDone = hodStage?.status === "SUBMITTED";
          const finalized = score?.status === "FINALIZED";
          const doneFlags = [goalsSubmitted, selfDone, managerDone, hodDone, finalized];

          function stateFor(i: number): StepState {
            if (doneFlags[i]) return "done";
            if (i < cycleStageIndex) return "attention";
            if (i === cycleStageIndex) return "current";
            return "upcoming";
          }

          const steps: Step[] = [
            { key: "goals", label: "Goals", state: goalsNeedRevision ? "attention" : goalsApproved ? "done" : stateFor(0) },
            { key: "self", label: "Self-Appraisal", state: stateFor(1) },
            { key: "manager", label: "Manager Review", state: stateFor(2) },
            { key: "hod", label: "HOD Review", state: stateFor(3) },
            { key: "final", label: "Finalized", state: stateFor(4) },
          ];

          const activeStep =
            steps.find((s) => s.state === "current") ??
            steps.find((s) => s.state === "attention") ??
            [...steps].reverse().find((s) => s.state === "done");
          const currentLabel = activeStep ? `${activeStep.label} — ${CURRENT_LABEL[activeStep.state]}` : "Not started";
          const urgent = steps.some((s) => s.state === "attention");

          return {
            id: member.id,
            name: member.name,
            title: member.title,
            avatarUrl: member.avatarUrl,
            steps,
            currentLabel,
            urgent,
            goals: memberKpis.map((k) => {
              const ks = scoresByKpi.get(k.id);
              return {
                id: k.id,
                title: k.title,
                weight: k.weight,
                status: k.status,
                lifecycleStatus: (k.lifecycleStatus as "ONGOING" | "COMPLETED") ?? "ONGOING",
                lmComment: k.lmComment,
                self: ks && (ks.selfRating != null || ks.selfComment) ? { rating: ks.selfRating, comment: ks.selfComment } : null,
                manager: ks && (ks.managerRating != null || ks.managerComment) ? { rating: ks.managerRating, comment: ks.managerComment } : null,
                hod: ks && (ks.hodRating != null || ks.hodComment) ? { rating: ks.hodRating, comment: ks.hodComment } : null,
              };
            }),
            overallRemarks: {
              self: selfStage?.overallComment ?? null,
              manager: mgrStage?.overallComment ?? null,
              hod: hodStage?.overallComment ?? null,
            },
            score: score
              ? {
                  kpiScore: score.kpiScore,
                  competencyScore: score.competencyScore,
                  finalScore: score.finalScore,
                  status: score.status,
                  published: score.published,
                }
              : null,
          };
        })
        .sort((a, b) => {
          // Overdue first, then in-progress, then done — most actionable at a glance.
          const rank = (m: TeamMemberTrail) => (m.urgent ? 0 : m.steps.some((s) => s.state === "current") ? 1 : 2);
          return rank(a) - rank(b) || a.name.localeCompare(b.name);
        });
    }
  }

  const myScores = await db
    .select()
    .from(quarterlyScores)
    .where(eq(quarterlyScores.employeeId, session.id));
  // Hidden from the employee's own dashboard until HR/Founder publish the
  // cycle's scores, even though HOD sign-off already finalized them.
  const finalizedScores = myScores
    .filter((s) => s.status === "FINALIZED" && s.published)
    .sort((a, b) => a.cycleId - b.cycleId);

  const scoreCycles = finalizedScores.length
    ? await db
        .select()
        .from(reviewCycles)
        .where(
          inArray(
            reviewCycles.id,
            finalizedScores.map((s) => s.cycleId)
          )
        )
    : [];
  const cycleNameById = new Map(scoreCycles.map((c) => [c.id, c.name]));

  const latestScore = finalizedScores[finalizedScores.length - 1] ?? null;

  const myAnnualPending =
    session.role === "LINE_MANAGER" || session.role === "HOD" || session.role === "FOUNDER"
      ? await db.select().from(annualReviews).where(eq(annualReviews.status, "PENDING_LM"))
      : [];

  // Where the "Active cycle" tile should take you — only pages every signed-in
  // employee can always open, and only when there's actually something of
  // theirs to see at that stage.
  const activeCycleHref =
    activeCycle && eligibleForActiveCycle
      ? activeCycle.status === "GOAL_SETTING"
        ? "/goals"
        : activeCycle.status === "SELF_APPRAISAL"
        ? "/appraisal/self"
        : activeCycle.status === "COMPLETED" || activeCycle.status === "CLOSED"
        ? "/my/history"
        : undefined
      : undefined;

  return (
    <div className="space-y-8">
      <div
        className="text-white flex items-center gap-5"
        style={{
          background: "linear-gradient(135deg, #0a0a0f 0%, #0a0a0f 60%, #0138f0 140%)",
          borderRadius: "1.25rem",
          padding: "1.75rem",
          boxShadow: "0 1px 2px rgba(10,10,15,.03), 0 12px 28px -18px rgba(10,10,15,.35)",
        }}
      >
        <Avatar
          name={session.name}
          avatarUrl={me?.avatarUrl}
          size={16}
          style={{ boxShadow: "0 0 0 2px rgba(255,255,255,0.2)" }}
        />
        <div>
          <p className="text-xs uppercase tracking-wide" style={{ color: "#93b4ff" }}>
            Welcome back
          </p>
          <h1 className="text-3xl font-semibold mt-1 tracking-tight">{session.name.split(" ")[0]}</h1>
          <p className="text-sm mt-1" style={{ color: "#c7c7d1" }}>
            {session.title} · {session.department}
          </p>
        </div>
      </div>

      {requestSteps.length > 0 && <RequestStatusPath cycleName={activeCycle!.name} steps={requestSteps} />}

      {teamMembersTrail.length > 0 && (
        <TeamRequestsPanel cycleName={activeCycle!.name} members={teamMembersTrail} />
      )}

      <div className="grid sm:grid-cols-4 gap-4">
        <StatTile
          label="Active cycle"
          value={activeCycle ? STAGE_LABEL[activeCycle.status] : "None"}
          sub={activeCycle?.name}
          href={activeCycleHref}
          gradient="from-blue-600 to-blue-400"
        />
        <StatTile
          label="My latest score"
          value={latestScore ? `${latestScore.finalScore}/100` : "—"}
          sub={latestScore?.finalScore != null ? scoreLabel(latestScore.finalScore) : "No scores yet"}
          href="/my/history"
          gradient="from-emerald-600 to-emerald-400"
        />
        {pendingReviewsCount > 0 ? (
          <StatTile
            label="Pending manager assessments"
            value={String(pendingReviewsCount)}
            href="/appraisal/team"
            gradient="from-amber-600 to-amber-400"
          />
        ) : (
          <StatTile label="Pending manager assessments" value="0" gradient="from-slate-400 to-slate-300" />
        )}
        {hodPendingCount > 0 ? (
          <StatTile
            label="Pending HOD sign-offs"
            value={String(hodPendingCount)}
            href="/appraisal/hod"
            gradient="from-violet-600 to-violet-400"
          />
        ) : myAnnualPending.length > 0 ? (
          <StatTile
            label="Final reviews awaiting recommendation"
            value={String(myAnnualPending.length)}
            href="/final-review"
            gradient="from-violet-600 to-violet-400"
          />
        ) : (
          <StatTile label="Pending HOD sign-offs" value="0" gradient="from-slate-400 to-slate-300" />
        )}
      </div>

      {myActions.length > 0 && (
        <div className="card border-amber-300 bg-amber-50">
          <p className="font-medium text-amber-900 mb-2">Action needed</p>
          <ul className="space-y-2">
            {myActions.map((a) => (
              <li key={a.href}>
                <Link href={a.href} className="text-sm text-amber-900 underline underline-offset-2">
                  {a.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card relative overflow-hidden">
          <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-blue-600 to-blue-400" />
          <p className="font-medium mb-3">My quarterly score trend</p>
          {finalizedScores.length === 0 ? (
            <p className="text-sm text-slate-500">No finalized scores yet.</p>
          ) : (
            <ScoreTrendChart
              data={finalizedScores.map((s) => ({
                label: cycleNameById.get(s.cycleId) ?? `#${s.cycleId}`,
                score: s.finalScore ?? 0,
              }))}
            />
          )}
        </div>

        <div className="card relative overflow-hidden">
          <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-violet-600 to-violet-400" />
          <p className="font-medium mb-3">My quarterly scores</p>
          {finalizedScores.length === 0 ? (
            <p className="text-sm text-slate-500">No finalized scores yet.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {[...finalizedScores].reverse().map((s) => (
                  <tr key={s.id} className="border-t border-slate-100">
                    <td className="py-2 text-slate-500">{cycleNameById.get(s.cycleId) ?? `Cycle #${s.cycleId}`}</td>
                    <td className="py-2 text-right font-medium">{s.finalScore}/100</td>
                    <td className="py-2 text-right text-slate-500">
                      {s.finalScore != null ? scoreLabel(s.finalScore) : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Link href="/my/history" className="text-sm underline underline-offset-2 mt-3 inline-block">
            View full history →
          </Link>
        </div>
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  sub,
  href,
  gradient,
}: {
  label: string;
  value: string;
  sub?: string;
  href?: string;
  gradient: string;
}) {
  const content = (
    <div
      className={`card relative overflow-hidden transition-all ${
        href ? "cursor-pointer hover:border-[#0138f0]/40 hover:shadow-md hover:-translate-y-0.5" : ""
      }`}
    >
      <div className={`absolute top-0 left-0 h-1 w-full bg-gradient-to-r ${gradient}`} />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-slate-500">{label}</p>
          <p className="text-2xl font-semibold mt-1">{value}</p>
          {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
        </div>
        {href && (
          <svg
            className="text-slate-300 shrink-0 mt-1"
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
          >
            <path d="M4 10.5L10 4.5M10 4.5H5M10 4.5V9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block">
      {content}
    </Link>
  ) : (
    content
  );
}
