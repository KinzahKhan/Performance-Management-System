"use server";

import { db } from "@/db";
import {
  kpis,
  kpiScores,
  competencyDefinitions,
  competencyRatings,
  appraisalStages,
  quarterlyScores,
  reviewCycles,
  employees,
} from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { requireSession } from "@/lib/guard";
import { audit } from "@/lib/audit";
import { computeKpiScore, computeCompetencyScore, computeFinalScore, COMPETENCY_RATING_MAX } from "@/lib/scoring";
import { queueNotification } from "@/lib/notify";
import { isPastDeadline, deadlineMessage } from "@/lib/deadlines";
import { ensureAnnualReview } from "@/lib/annual-review";
import { revalidatePath } from "next/cache";

export type AppraisalFormState = { error?: string; success?: string };

async function getOrCreateKpiScore(kpiId: number) {
  const rows = await db.select().from(kpiScores).where(eq(kpiScores.kpiId, kpiId)).limit(1);
  if (rows[0]) return rows[0];
  const [created] = await db.insert(kpiScores).values({ kpiId }).returning();
  return created;
}

// ---------------------------------------------------------------------------
// SELF appraisal
// ---------------------------------------------------------------------------
export async function submitSelfAppraisalAction(
  cycleId: number,
  ratings: { kpiId: number; rating: number; comment: string }[],
  overallComment?: string,
  completeKpiIds?: number[]
): Promise<AppraisalFormState> {
  const session = await requireSession();
  const cycleRows = await db.select().from(reviewCycles).where(eq(reviewCycles.id, cycleId)).limit(1);
  if (!cycleRows[0]) return { error: "Cycle not found." };
  if (session.role !== "FOUNDER" && isPastDeadline(cycleRows[0].selfAppraisalEnd)) {
    return { error: deadlineMessage("Self-appraisal", cycleRows[0].selfAppraisalEnd!) };
  }

  const myKpis = await db
    .select()
    .from(kpis)
    .where(and(eq(kpis.cycleId, cycleId), eq(kpis.employeeId, session.id)));
  if (myKpis.length === 0) return { error: "No approved KPIs found for this cycle." };

  for (const r of ratings) {
    const kpi = myKpis.find((k) => k.id === r.kpiId);
    if (!kpi) continue;
    if (r.rating < 0 || r.rating > 100) return { error: "Ratings must be between 0 and 100." };
    const score = await getOrCreateKpiScore(r.kpiId);
    await db
      .update(kpiScores)
      .set({ selfRating: r.rating, selfComment: r.comment })
      .where(eq(kpiScores.id, score.id));
  }

  // Goals the employee flagged as fully achieved — locked so they stop
  // coming up for re-rating in later cycles, while their rating stays put
  // and keeps counting toward this quarter's weighted KPI score.
  if (completeKpiIds && completeKpiIds.length > 0) {
    const now = new Date().toISOString();
    for (const kpiId of completeKpiIds) {
      const kpi = myKpis.find((k) => k.id === kpiId && k.employeeId === session.id);
      if (!kpi) continue;
      await db.update(kpis).set({ lifecycleStatus: "COMPLETED", completedAt: now }).where(eq(kpis.id, kpiId));
    }
  }

  await db
    .update(appraisalStages)
    .set({
      status: "SUBMITTED",
      submittedAt: new Date().toISOString(),
      submittedBy: session.id,
      overallComment: overallComment || null,
    })
    .where(
      and(
        eq(appraisalStages.cycleId, cycleId),
        eq(appraisalStages.employeeId, session.id),
        eq(appraisalStages.stage, "SELF")
      )
    );

  // Notify the line manager that a manager assessment is now ready.
  const emp = await db.select().from(employees).where(eq(employees.id, session.id)).limit(1);
  const cycle = await db.select().from(reviewCycles).where(eq(reviewCycles.id, cycleId)).limit(1);
  if (emp[0]?.managerId && cycle[0]) {
    await queueNotification(
      emp[0].managerId,
      "STAGE_READY_MANAGER",
      { employeeName: emp[0].name, cycleName: cycle[0].name, deadline: cycle[0].managerAssessmentEnd ?? undefined },
      cycleId
    );
  }

  await audit(session.id, "SELF_APPRAISAL_SUBMITTED", "review_cycle", cycleId);
  revalidatePath("/appraisal/self");
  revalidatePath("/dashboard");
  return { success: "Self-appraisal submitted." };
}

// ---------------------------------------------------------------------------
// MANAGER assessment
// ---------------------------------------------------------------------------
export async function submitManagerAssessmentAction(
  cycleId: number,
  employeeId: number,
  kpiRatings: { kpiId: number; rating: number; comment: string }[],
  competencyScores: { competencyId: number; rating: number; comment: string }[]
): Promise<AppraisalFormState> {
  const session = await requireSession(["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"]);
  const isAdminOverride = session.role === "HR_ADMIN" || session.role === "FOUNDER";

  const emp = await db.select().from(employees).where(eq(employees.id, employeeId)).limit(1);
  if (!emp[0] || (!isAdminOverride && emp[0].managerId !== session.id)) {
    return { error: "You are not the line manager for this employee." };
  }

  const cycleRows = await db.select().from(reviewCycles).where(eq(reviewCycles.id, cycleId)).limit(1);
  if (!cycleRows[0]) return { error: "Cycle not found." };
  if (session.role !== "FOUNDER" && isPastDeadline(cycleRows[0].managerAssessmentEnd)) {
    return { error: deadlineMessage("Manager assessment", cycleRows[0].managerAssessmentEnd!) };
  }

  for (const r of kpiRatings) {
    if (r.rating < 0 || r.rating > 100) return { error: "Ratings must be between 0 and 100." };
    const score = await getOrCreateKpiScore(r.kpiId);
    await db
      .update(kpiScores)
      .set({ managerRating: r.rating, managerComment: r.comment })
      .where(eq(kpiScores.id, score.id));
  }

  for (const c of competencyScores) {
    if (c.rating < 0 || c.rating > COMPETENCY_RATING_MAX) return { error: "Competency ratings must be 0-5." };
    const existing = await db
      .select()
      .from(competencyRatings)
      .where(
        and(
          eq(competencyRatings.cycleId, cycleId),
          eq(competencyRatings.employeeId, employeeId),
          eq(competencyRatings.competencyId, c.competencyId)
        )
      )
      .limit(1);
    if (existing[0]) {
      await db
        .update(competencyRatings)
        .set({ managerRating: c.rating, managerComment: c.comment })
        .where(eq(competencyRatings.id, existing[0].id));
    } else {
      await db.insert(competencyRatings).values({
        cycleId,
        employeeId,
        competencyId: c.competencyId,
        managerRating: c.rating,
        managerComment: c.comment,
      });
    }
  }

  await db
    .update(appraisalStages)
    .set({ status: "SUBMITTED", submittedAt: new Date().toISOString(), submittedBy: session.id })
    .where(
      and(
        eq(appraisalStages.cycleId, cycleId),
        eq(appraisalStages.employeeId, employeeId),
        eq(appraisalStages.stage, "MANAGER")
      )
    );

  const cycle = await db.select().from(reviewCycles).where(eq(reviewCycles.id, cycleId)).limit(1);

  // If this employee's HOD is the same person as their line manager, there is no
  // separate HOD sign-off to wait for — auto-complete the HOD stage using the
  // same ratings the manager just submitted, and finalize the quarterly score now.
  const skipHod = !!emp[0].hodId && emp[0].hodId === emp[0].managerId;

  if (skipHod) {
    for (const r of kpiRatings) {
      const score = await getOrCreateKpiScore(r.kpiId);
      await db
        .update(kpiScores)
        .set({ hodRating: r.rating, hodComment: r.comment, finalRating: r.rating })
        .where(eq(kpiScores.id, score.id));
    }
    for (const c of competencyScores) {
      const existing = await db
        .select()
        .from(competencyRatings)
        .where(
          and(
            eq(competencyRatings.cycleId, cycleId),
            eq(competencyRatings.employeeId, employeeId),
            eq(competencyRatings.competencyId, c.competencyId)
          )
        )
        .limit(1);
      if (existing[0]) {
        await db
          .update(competencyRatings)
          .set({ hodRating: c.rating, hodComment: c.comment })
          .where(eq(competencyRatings.id, existing[0].id));
      }
    }

    await db
      .update(appraisalStages)
      .set({ status: "SUBMITTED", submittedAt: new Date().toISOString(), submittedBy: session.id })
      .where(
        and(
          eq(appraisalStages.cycleId, cycleId),
          eq(appraisalStages.employeeId, employeeId),
          eq(appraisalStages.stage, "HOD")
        )
      );

    const finalScore = await finalizeQuarterlyScore(cycleId, employeeId);
    await audit(session.id, "MANAGER_ASSESSMENT_SUBMITTED", "employee", employeeId, { cycleId });
    await audit(session.id, "HOD_STAGE_AUTO_COMPLETED", "employee", employeeId, {
      cycleId,
      reason: "Line manager and HOD are the same person.",
      finalScore,
    });
    revalidatePath("/appraisal/team");
    revalidatePath("/appraisal/hod");
    revalidatePath("/dashboard");
    return {
      success:
        finalScore != null
          ? `Manager assessment submitted. This employee's LM and HOD are the same person, so the HOD stage was auto-completed and the quarter finalized. Final score: ${finalScore}/100.`
          : "Manager assessment submitted. HOD stage auto-completed (LM and HOD are the same person).",
    };
  }

  if (emp[0].hodId && cycle[0]) {
    await queueNotification(
      emp[0].hodId,
      "STAGE_READY_HOD",
      { employeeName: emp[0].name, cycleName: cycle[0].name, deadline: cycle[0].hodAssessmentEnd ?? undefined },
      cycleId
    );
  }

  await audit(session.id, "MANAGER_ASSESSMENT_SUBMITTED", "employee", employeeId, { cycleId });
  revalidatePath("/appraisal/team");
  revalidatePath("/dashboard");
  return { success: "Manager assessment submitted." };
}

// ---------------------------------------------------------------------------
// Shared: compute & finalize a quarterly score from whatever KPI/competency
// ratings are on file (used by the HOD sign-off, and by the manager
// assessment when the employee's line manager and HOD are the same person —
// in that case there is no separate HOD stage to wait for).
// ---------------------------------------------------------------------------
async function finalizeQuarterlyScore(cycleId: number, employeeId: number) {
  const emp = await db.select().from(employees).where(eq(employees.id, employeeId)).limit(1);
  const cycle = await db.select().from(reviewCycles).where(eq(reviewCycles.id, cycleId)).limit(1);
  if (!emp[0] || !cycle[0]) return null;

  const allKpis = await db.select().from(kpis).where(and(eq(kpis.cycleId, cycleId), eq(kpis.employeeId, employeeId)));
  const allKpiScores = await db.select().from(kpiScores);
  const kpiScoreByKpiId = new Map(allKpiScores.map((s) => [s.kpiId, s]));

  const kpiScore = computeKpiScore(
    allKpis.map((k) => {
      const s = kpiScoreByKpiId.get(k.id);
      return { weight: k.weight, finalRating: s?.finalRating ?? s?.managerRating ?? s?.selfRating ?? 0 };
    }),
    cycle[0].kpiWeightPool
  );

  const compRatings = await db
    .select()
    .from(competencyRatings)
    .where(and(eq(competencyRatings.cycleId, cycleId), eq(competencyRatings.employeeId, employeeId)));
  const resolvedCompRatings = compRatings.map((c) => c.hodRating ?? c.managerRating ?? 0);
  const competencyScore = computeCompetencyScore(resolvedCompRatings, cycle[0].competencyWeightPool);

  const finalScore = computeFinalScore(kpiScore, competencyScore);

  const existingQs = await db
    .select()
    .from(quarterlyScores)
    .where(and(eq(quarterlyScores.cycleId, cycleId), eq(quarterlyScores.employeeId, employeeId)))
    .limit(1);

  if (existingQs[0]) {
    await db
      .update(quarterlyScores)
      .set({ kpiScore, competencyScore, finalScore, status: "FINALIZED", finalizedAt: new Date().toISOString() })
      .where(eq(quarterlyScores.id, existingQs[0].id));
  } else {
    await db.insert(quarterlyScores).values({
      cycleId,
      employeeId,
      kpiScore,
      competencyScore,
      finalScore,
      status: "FINALIZED",
      finalizedAt: new Date().toISOString(),
    });
  }

  await queueNotification(
    employeeId,
    "QUARTER_FINALIZED",
    { employeeName: emp[0].name, cycleName: cycle[0].name, extra: { finalScore } },
    cycleId
  );

  if (cycle[0].quarter === 4) {
    await ensureAnnualReview(employeeId, cycle[0].year);
  }

  return finalScore;
}

// ---------------------------------------------------------------------------
// HOD assessment (final sign-off — computes & finalizes the quarterly score)
// ---------------------------------------------------------------------------
export async function submitHodAssessmentAction(
  cycleId: number,
  employeeId: number,
  kpiRatings: { kpiId: number; rating: number; comment: string }[],
  competencyScores: { competencyId: number; rating: number; comment: string }[]
): Promise<AppraisalFormState> {
  const session = await requireSession(["HOD", "HR_ADMIN", "FOUNDER"]);
  const isAdminOverride = session.role === "HR_ADMIN" || session.role === "FOUNDER";

  const emp = await db.select().from(employees).where(eq(employees.id, employeeId)).limit(1);
  if (!emp[0] || (!isAdminOverride && emp[0].hodId !== session.id)) {
    return { error: "You are not the HOD for this employee." };
  }

  const cycle = await db.select().from(reviewCycles).where(eq(reviewCycles.id, cycleId)).limit(1);
  if (!cycle[0]) return { error: "Cycle not found." };
  if (session.role !== "FOUNDER" && isPastDeadline(cycle[0].hodAssessmentEnd)) {
    return { error: deadlineMessage("HOD sign-off", cycle[0].hodAssessmentEnd!) };
  }

  for (const r of kpiRatings) {
    if (r.rating < 0 || r.rating > 100) return { error: "Ratings must be between 0 and 100." };
    const score = await getOrCreateKpiScore(r.kpiId);
    await db
      .update(kpiScores)
      .set({ hodRating: r.rating, hodComment: r.comment, finalRating: r.rating })
      .where(eq(kpiScores.id, score.id));
  }

  for (const c of competencyScores) {
    if (c.rating < 0 || c.rating > COMPETENCY_RATING_MAX) return { error: "Competency ratings must be 0-5." };
    const existing = await db
      .select()
      .from(competencyRatings)
      .where(
        and(
          eq(competencyRatings.cycleId, cycleId),
          eq(competencyRatings.employeeId, employeeId),
          eq(competencyRatings.competencyId, c.competencyId)
        )
      )
      .limit(1);
    if (existing[0]) {
      await db
        .update(competencyRatings)
        .set({ hodRating: c.rating, hodComment: c.comment })
        .where(eq(competencyRatings.id, existing[0].id));
    } else {
      await db.insert(competencyRatings).values({
        cycleId,
        employeeId,
        competencyId: c.competencyId,
        hodRating: c.rating,
        hodComment: c.comment,
      });
    }
  }

  await db
    .update(appraisalStages)
    .set({ status: "SUBMITTED", submittedAt: new Date().toISOString(), submittedBy: session.id })
    .where(
      and(
        eq(appraisalStages.cycleId, cycleId),
        eq(appraisalStages.employeeId, employeeId),
        eq(appraisalStages.stage, "HOD")
      )
    );

  // ---- Finalize the quarterly score ----
  const finalScore = await finalizeQuarterlyScore(cycleId, employeeId);
  if (finalScore == null) return { error: "Could not finalize — employee or cycle not found." };

  await audit(session.id, "HOD_ASSESSMENT_SUBMITTED", "employee", employeeId, { cycleId, finalScore });
  revalidatePath("/appraisal/hod");
  revalidatePath("/dashboard");
  return { success: `Assessment finalized. Final score: ${finalScore}/100.` };
}

export async function getCompetencyDefinitionsAction() {
  return db.select().from(competencyDefinitions).where(eq(competencyDefinitions.active, true));
}
