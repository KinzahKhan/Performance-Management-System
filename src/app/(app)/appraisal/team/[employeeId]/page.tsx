import { requireSession } from "@/lib/guard";
import { db } from "@/db";
import { kpis, kpiScores, competencyDefinitions, competencyRatings } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { getCycle, getEmployee, getStage } from "@/lib/queries";
import { redirect } from "next/navigation";
import AssessmentForm from "../../assessment-form";

export default async function ManagerAssessmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ employeeId: string }>;
  searchParams: Promise<{ cycle?: string }>;
}) {
  const session = await requireSession(["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"]);
  const { employeeId } = await params;
  const { cycle: cycleIdStr } = await searchParams;
  const empId = Number(employeeId);
  const cycleId = Number(cycleIdStr);
  if (!empId || !cycleId) redirect("/appraisal/team");

  const employee = await getEmployee(empId);
  const cycle = await getCycle(cycleId);
  if (!employee || !cycle) redirect("/appraisal/team");
  const isAdmin = session.role === "HR_ADMIN" || session.role === "FOUNDER";
  const onBehalf = isAdmin && employee.managerId !== session.id;
  if (!isAdmin && employee.managerId !== session.id) redirect("/appraisal/team");

  const myKpis = await db
    .select()
    .from(kpis)
    .where(and(eq(kpis.cycleId, cycleId), eq(kpis.employeeId, empId)));
  const kpiIds = myKpis.map((k) => k.id);
  const scores = kpiIds.length ? await db.select().from(kpiScores).where(inArray(kpiScores.kpiId, kpiIds)) : [];
  const scoreMap = new Map(scores.map((s) => [s.kpiId, s]));

  const competencies = await db.select().from(competencyDefinitions).where(eq(competencyDefinitions.active, true));
  const compRatings = await db
    .select()
    .from(competencyRatings)
    .where(and(eq(competencyRatings.cycleId, cycleId), eq(competencyRatings.employeeId, empId)));
  const compRatingMap = new Map(compRatings.map((c) => [c.competencyId, c]));

  const stage = await getStage(empId, cycleId, "MANAGER");
  const readOnly = stage?.status === "SUBMITTED";

  return (
    <div className="space-y-6 w-full" style={{ maxWidth: 672, margin: "0 auto" }}>
      <div>
        <h1 className="text-2xl font-semibold">Manager Assessment — {employee.name}</h1>
        <p className="text-slate-500 text-sm mt-1">
          {cycle.name} · {employee.title}
        </p>
        {onBehalf && (
          <p className="text-xs mt-2 px-3 py-2 rounded-lg" style={{ background: "#fffbeb", color: "#b45309" }}>
            You&apos;re filling this in on the line manager&apos;s behalf as HR/Founder — it&apos;ll be recorded as submitted by you.
          </p>
        )}
      </div>
      <AssessmentForm
        stage="MANAGER"
        cycleId={cycleId}
        employeeId={empId}
        readOnly={readOnly}
        kpiWeightPool={cycle.kpiWeightPool}
        competencyWeightPool={cycle.competencyWeightPool}
        kpis={myKpis.map((k) => {
          const s = scoreMap.get(k.id);
          return {
            id: k.id,
            title: k.title,
            weight: k.weight,
            selfRating: s?.selfRating ?? null,
            selfComment: s?.selfComment ?? "",
            managerRating: null,
            managerComment: "",
            priorRating: s?.managerRating ?? null,
            priorComment: s?.managerComment ?? "",
          };
        })}
        competencies={competencies.map((c) => {
          const r = compRatingMap.get(c.id);
          return {
            id: c.id,
            name: c.name,
            managerRating: null,
            managerComment: "",
            priorRating: r?.managerRating ?? null,
            priorComment: r?.managerComment ?? "",
          };
        })}
      />
    </div>
  );
}
