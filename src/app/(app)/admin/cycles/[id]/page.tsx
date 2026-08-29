import { getCycle, getAllEmployees, getAllStages } from "@/lib/queries";
import { db } from "@/db";
import { kpis, quarterlyScores } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { isEligibleForCycle } from "@/lib/eligibility";
import DateForm from "./date-form";
import ScoringForm from "./scoring-form";
import AdvanceButton from "./advance-button";
import PublishButton from "./publish-button";

export default async function CycleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cycle = await getCycle(Number(id));
  if (!cycle) notFound();

  const employees = await getAllEmployees();
  const activeEmployees = employees.filter((e) => e.active);
  const eligibleEmployees = activeEmployees.filter((e) => isEligibleForCycle(e, cycle));
  const stages = await getAllStages(cycle.id);
  const cycleKpis = await db.select().from(kpis).where(eq(kpis.cycleId, cycle.id));

  const goalsSubmitted = new Set(
    cycleKpis.filter((k) => k.status !== "DRAFT").map((k) => k.employeeId)
  ).size;

  const countByStage = (stage: "SELF" | "MANAGER" | "HOD") =>
    stages.filter((s) => s.stage === stage && s.status === "SUBMITTED").length;

  const unpublishedCount = (
    await db
      .select()
      .from(quarterlyScores)
      .where(
        and(
          eq(quarterlyScores.cycleId, cycle.id),
          eq(quarterlyScores.status, "FINALIZED"),
          eq(quarterlyScores.published, false)
        )
      )
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{cycle.name}</h1>
          <p className="text-slate-500 text-sm mt-1">
            Status: <span className="font-medium">{cycle.status.replace("_", " ")}</span>
          </p>
        </div>
        <AdvanceButton cycleId={cycle.id} status={cycle.status} />
      </div>

      {cycle.eligibilityJoinCutoff && (
        <div className="card bg-blue-50 border-blue-200 text-sm text-blue-900">
          Eligibility cutoff: only employees who joined on or before{" "}
          <strong>{cycle.eligibilityJoinCutoff}</strong> participate in this cycle —{" "}
          {eligibleEmployees.length} of {activeEmployees.length} active employees are eligible.
        </div>
      )}

      <div className="grid sm:grid-cols-4 gap-4">
        <StatCard label="Goals submitted" value={`${goalsSubmitted} / ${eligibleEmployees.length}`} />
        <StatCard label="Self-appraisals" value={`${countByStage("SELF")} / ${eligibleEmployees.length}`} />
        <StatCard label="Manager assessments" value={`${countByStage("MANAGER")} / ${eligibleEmployees.length}`} />
        <StatCard label="HOD sign-offs" value={`${countByStage("HOD")} / ${eligibleEmployees.length}`} />
      </div>

      <div className="card">
        <p className="font-medium mb-3">Stage timeline &amp; eligibility</p>
        <DateForm cycle={cycle} />
      </div>

      <div className="card">
        <p className="font-medium mb-1">Scoring rules</p>
        <p className="text-xs text-slate-500 mb-3">
          Controls the KPI weight pool, competency weight pool, and the min/max weight an
          employee can put on a single KPI for this cycle.
        </p>
        <ScoringForm
          cycleId={cycle.id}
          kpiWeightPool={cycle.kpiWeightPool}
          competencyWeightPool={cycle.competencyWeightPool}
          minKpiWeight={cycle.minKpiWeight}
          maxKpiWeight={cycle.maxKpiWeight}
        />
      </div>

      <div className="card">
        <p className="font-medium mb-1">Publish scores</p>
        <p className="text-xs text-slate-500 mb-3">
          Employees can&apos;t see their KPI/competency/final scores for this cycle until you
          publish them here, even after their manager and HOD have finalized them.
        </p>
        <PublishButton cycleId={cycle.id} count={unpublishedCount} />
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="card">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-xl font-semibold mt-1">{value}</p>
    </div>
  );
}
