import { requireSession } from "@/lib/guard";
import { db } from "@/db";
import { kpis, reviewCycles, goalLibrary } from "@/db/schema";
import { and, eq, or, isNull } from "drizzle-orm";
import { isEligibleForCycle } from "@/lib/eligibility";
import { isPastDeadline } from "@/lib/deadlines";
import GoalsForm from "./goals-form";

export default async function GoalsPage() {
  const session = await requireSession();

  const openCycles = await db
    .select()
    .from(reviewCycles)
    .where(eq(reviewCycles.status, "GOAL_SETTING"));
  const cycle = openCycles[0] ?? null;
  const eligible = cycle ? isEligibleForCycle(session, cycle) : true;
  const closed =
    !!cycle && session.role !== "FOUNDER" && isPastDeadline(cycle.goalSettingEnd);

  const myKpis = cycle
    ? await db
        .select()
        .from(kpis)
        .where(and(eq(kpis.employeeId, session.id), eq(kpis.cycleId, cycle.id)))
    : [];

  const library = cycle
    ? await db
        .select()
        .from(goalLibrary)
        .where(
          and(
            eq(goalLibrary.status, "PUBLISHED"),
            or(isNull(goalLibrary.department), eq(goalLibrary.department, session.department))
          )
        )
    : [];

  return (
    <div className="space-y-6 w-full" style={{ maxWidth: 672, margin: "0 auto" }}>
      <div>
        <h1 className="text-2xl font-semibold">Goal Setting</h1>
        <p className="text-slate-500 text-sm mt-1">
          Define your KPIs for the quarter and give each one a relative weight — however you
          weight them, they're automatically scaled to the full {cycle?.kpiWeightPool ?? 80}-point
          KPI score. The remaining {cycle?.competencyWeightPool ?? 20} points come from your
          competency assessment.
        </p>
      </div>

      {!cycle ? (
        <div className="card text-sm text-slate-500">
          Goal setting is not currently open. Check back when the next cycle begins, or see
          the dashboard for the current cycle status.
        </div>
      ) : !eligible ? (
        <div className="card text-sm text-slate-500">
          You joined on {session.joinDate}, which is after {cycle.name}&apos;s eligibility
          cutoff ({cycle.eligibilityJoinCutoff}). You&apos;ll be included starting with the next
          cycle you&apos;re eligible for.
        </div>
      ) : closed ? (
        <div className="card border-amber-300 bg-amber-50 text-sm text-amber-900">
          Goal setting for {cycle.name} closed on {cycle.goalSettingEnd} — the deadline has
          passed. Contact your HR Admin or Founder if you need an exception.
        </div>
      ) : (
        <GoalsForm
          cycleId={cycle.id}
          cycleName={cycle.name}
          pool={cycle.kpiWeightPool}
          minWeight={cycle.minKpiWeight}
          maxWeight={cycle.maxKpiWeight}
          kpis={myKpis.map((k) => ({
            id: k.id,
            title: k.title,
            description: k.description,
            weight: k.weight,
            status: k.status,
            lmComment: k.lmComment,
            lifecycleStatus: (k.lifecycleStatus as "ONGOING" | "COMPLETED") ?? "ONGOING",
            startDate: k.startDate,
            targetDate: k.targetDate,
          }))}
          library={library.map((l) => ({
            id: l.id,
            title: l.title,
            description: l.description,
            suggestedWeight: l.suggestedWeight,
          }))}
        />
      )}
    </div>
  );
}
