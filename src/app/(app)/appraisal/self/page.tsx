import { requireSession } from "@/lib/guard";
import { db } from "@/db";
import { kpis, kpiScores, reviewCycles } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { getStage } from "@/lib/queries";
import { isPastDeadline } from "@/lib/deadlines";
import SelfAppraisalForm from "./self-form";

export default async function SelfAppraisalPage() {
  const session = await requireSession();

  const cycles = await db
    .select()
    .from(reviewCycles)
    .where(eq(reviewCycles.status, "SELF_APPRAISAL"));
  const cycle = cycles[0] ?? null;

  if (!cycle) {
    return (
      <div className="space-y-6 w-full" style={{ maxWidth: 672, margin: "0 auto" }}>
        <h1 className="text-2xl font-semibold">Self-Appraisal</h1>
        <div className="card text-sm text-slate-500">
          Self-appraisal is not currently open.
        </div>
      </div>
    );
  }

  const myKpis = await db
    .select()
    .from(kpis)
    .where(and(eq(kpis.cycleId, cycle.id), eq(kpis.employeeId, session.id), eq(kpis.status, "APPROVED")));

  const kpiIds = myKpis.map((k) => k.id);
  const scores = kpiIds.length
    ? await db.select().from(kpiScores).where(inArray(kpiScores.kpiId, kpiIds))
    : [];
  const scoreMap = new Map(scores.map((s) => [s.kpiId, s]));

  const stage = await getStage(session.id, cycle.id, "SELF");
  const alreadySubmitted = stage?.status === "SUBMITTED";
  const closed = session.role !== "FOUNDER" && isPastDeadline(cycle.selfAppraisalEnd);
  const overallComment = stage?.overallComment ?? "";

  return (
    <div className="space-y-6 w-full" style={{ maxWidth: 672, margin: "0 auto" }}>
      <div>
        <h1 className="text-2xl font-semibold">Self-Appraisal — {cycle.name}</h1>
        <p className="text-slate-500 text-sm mt-1">
          Rate your achievement (0-100%) against each KPI you set for this quarter.
        </p>
      </div>

      {myKpis.length === 0 ? (
        <div className="card text-sm text-slate-500">
          You have no approved KPIs for this cycle yet — check with your line manager.
        </div>
      ) : (
        <SelfAppraisalForm
          cycleId={cycle.id}
          alreadySubmitted={alreadySubmitted}
          closed={closed}
          overallComment={overallComment}
          kpis={myKpis.map((k) => ({
            id: k.id,
            title: k.title,
            description: k.description,
            targetDescription: k.targetDescription,
            weight: k.weight,
            lifecycleStatus: (k.lifecycleStatus as "ONGOING" | "COMPLETED") ?? "ONGOING",
            selfRating: scoreMap.get(k.id)?.selfRating ?? null,
            selfComment: scoreMap.get(k.id)?.selfComment ?? "",
          }))}
        />
      )}
    </div>
  );
}
