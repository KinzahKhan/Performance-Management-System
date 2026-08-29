"use server";

import { db } from "@/db";
import {
  reviewCycles,
  employees,
  quarterlyScores,
  kpis,
  kpiScores,
  competencyRatings,
  appraisalStages,
} from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { requireSession } from "@/lib/guard";
import { audit } from "@/lib/audit";
import { queueNotification } from "@/lib/notify";
import { runReminderSweep } from "@/lib/reminders";
import { flushQueuedNotifications } from "@/lib/notify";
import { isEligibleForCycle } from "@/lib/eligibility";
import { revalidatePath } from "next/cache";
import type { CycleStatus } from "@/db/schema";

export type ActionState = { error?: string; success?: string };

export async function createCycleAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireSession(["HR_ADMIN", "FOUNDER"]);
  const year = Number(formData.get("year"));
  const quarter = Number(formData.get("quarter"));
  if (!year || quarter < 1 || quarter > 4) return { error: "Invalid year/quarter." };

  const existing = await db
    .select()
    .from(reviewCycles)
    .where(and(eq(reviewCycles.year, year), eq(reviewCycles.quarter, quarter)))
    .limit(1);
  if (existing[0]) return { error: `${year} Q${quarter} already exists.` };

  await db.insert(reviewCycles).values({
    year,
    quarter,
    name: `${year} Q${quarter}`,
    status: "DRAFT",
    createdBy: session.id,
  });
  await audit(session.id, "CYCLE_CREATED", "review_cycle", undefined, { year, quarter });
  revalidatePath("/admin/cycles");
  return { success: `${year} Q${quarter} created.` };
}

/**
 * Deletes a cycle outright — only safe while it has no submitted data yet
 * (a DRAFT/mistaken cycle, or one nobody has touched). Once employees have
 * submitted goals or scores exist, deleting would silently destroy real
 * performance records, so we block it and point the admin at closing the
 * cycle instead.
 */
export async function deleteCycleAction(cycleId: number): Promise<ActionState> {
  const session = await requireSession(["FOUNDER"]);

  const cycle = (await db.select().from(reviewCycles).where(eq(reviewCycles.id, cycleId)).limit(1))[0];
  if (!cycle) return { error: "Cycle not found." };

  const cycleKpis = await db.select().from(kpis).where(eq(kpis.cycleId, cycleId));
  const hasSubmittedKpis = cycleKpis.some((k) => k.status !== "DRAFT");
  const scores = await db.select().from(quarterlyScores).where(eq(quarterlyScores.cycleId, cycleId));

  if (hasSubmittedKpis || scores.length > 0) {
    return {
      error:
        "This cycle already has submitted goals or scores — deleting it would destroy real records. Close it instead if it's no longer needed.",
    };
  }

  // Nothing submitted yet, so it's safe to clear out any draft-only leftovers
  // (unsubmitted KPIs, empty stage rows) along with the cycle itself.
  if (cycleKpis.length > 0) {
    await db.delete(kpiScores).where(
      inArray(
        kpiScores.kpiId,
        cycleKpis.map((k) => k.id)
      )
    );
    await db.delete(kpis).where(eq(kpis.cycleId, cycleId));
  }
  await db.delete(competencyRatings).where(eq(competencyRatings.cycleId, cycleId));
  await db.delete(appraisalStages).where(eq(appraisalStages.cycleId, cycleId));
  await db.delete(reviewCycles).where(eq(reviewCycles.id, cycleId));

  await audit(session.id, "CYCLE_DELETED", "review_cycle", cycleId, { name: cycle.name });
  revalidatePath("/admin/cycles");
  return { success: `${cycle.name} deleted.` };
}

export async function updateCycleDatesAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireSession(["HR_ADMIN", "FOUNDER"]);
  const cycleId = Number(formData.get("cycleId"));
  const fields = [
    "goalSettingStart",
    "goalSettingEnd",
    "selfAppraisalStart",
    "selfAppraisalEnd",
    "managerAssessmentStart",
    "managerAssessmentEnd",
    "hodAssessmentStart",
    "hodAssessmentEnd",
    "eligibilityJoinCutoff",
  ] as const;

  const values: Record<string, string | null> = {};
  for (const f of fields) {
    const v = String(formData.get(f) || "");
    values[f] = v || null;
  }

  await db.update(reviewCycles).set(values).where(eq(reviewCycles.id, cycleId));
  await audit(session.id, "CYCLE_DATES_UPDATED", "review_cycle", cycleId, values);
  revalidatePath(`/admin/cycles/${cycleId}`);
  return { success: "Dates updated." };
}

export async function updateCycleScoringAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireSession(["HR_ADMIN", "FOUNDER"]);
  const cycleId = Number(formData.get("cycleId"));
  const kpiWeightPool = Number(formData.get("kpiWeightPool"));
  const competencyWeightPool = Number(formData.get("competencyWeightPool"));
  const minKpiWeight = Number(formData.get("minKpiWeight"));
  const maxKpiWeight = Number(formData.get("maxKpiWeight"));

  if (![kpiWeightPool, competencyWeightPool, minKpiWeight, maxKpiWeight].every((n) => Number.isFinite(n) && n > 0)) {
    return { error: "All scoring values must be positive numbers." };
  }
  if (minKpiWeight >= maxKpiWeight) {
    return { error: "Min KPI weight must be less than max KPI weight." };
  }
  if (maxKpiWeight > kpiWeightPool) {
    return { error: "Max KPI weight can't exceed the KPI weight pool." };
  }

  await db
    .update(reviewCycles)
    .set({ kpiWeightPool, competencyWeightPool, minKpiWeight, maxKpiWeight })
    .where(eq(reviewCycles.id, cycleId));
  await audit(session.id, "CYCLE_SCORING_UPDATED", "review_cycle", cycleId, {
    kpiWeightPool,
    competencyWeightPool,
    minKpiWeight,
    maxKpiWeight,
  });
  revalidatePath(`/admin/cycles/${cycleId}`);
  revalidatePath("/goals");
  return { success: "Scoring rules updated." };
}

const STATUS_FLOW: CycleStatus[] = [
  "DRAFT",
  "GOAL_SETTING",
  "SELF_APPRAISAL",
  "MANAGER_ASSESSMENT",
  "HOD_ASSESSMENT",
  "COMPLETED",
  "CLOSED",
];

export async function advanceCycleStatusAction(cycleId: number): Promise<ActionState> {
  const session = await requireSession(["HR_ADMIN", "FOUNDER"]);
  const rows = await db.select().from(reviewCycles).where(eq(reviewCycles.id, cycleId)).limit(1);
  const cycle = rows[0];
  if (!cycle) return { error: "Cycle not found." };
  const idx = STATUS_FLOW.indexOf(cycle.status);
  if (idx === -1 || idx === STATUS_FLOW.length - 1) return { error: "Cycle already closed." };
  const nextStatus = STATUS_FLOW[idx + 1];

  // Only one cycle can be "current" (i.e. not DRAFT and not CLOSED) at a
  // time — every dashboard, stat tile, and team-status view picks "the"
  // active cycle by assuming there's exactly one. Opening a second one
  // silently while another is still in flight breaks all of that (an
  // employee's real, in-progress cycle gets shadowed by a stale one), so
  // block it here rather than relying on admins to remember.
  if (cycle.status === "DRAFT") {
    const allCycles = await db.select().from(reviewCycles);
    const stillOpen = allCycles.find(
      (c) => c.id !== cycleId && c.status !== "DRAFT" && c.status !== "CLOSED"
    );
    if (stillOpen) {
      return {
        error: `${stillOpen.name} is still active (${stillOpen.status.replace(
          "_",
          " "
        )}). Close it before opening ${cycle.name} — only one cycle can be active at a time.`,
      };
    }
  }

  await db.update(reviewCycles).set({ status: nextStatus }).where(eq(reviewCycles.id, cycleId));
  await audit(session.id, "CYCLE_STATUS_ADVANCED", "review_cycle", cycleId, { from: cycle.status, to: nextStatus });

  // Notify eligible active employees when the goal-setting or self-appraisal window opens.
  // (Employees who joined after the cycle's eligibility cutoff sit this cycle out.)
  if (nextStatus === "GOAL_SETTING" || nextStatus === "SELF_APPRAISAL") {
    const all = (await db.select().from(employees).where(eq(employees.active, true))).filter((e) =>
      isEligibleForCycle(e, cycle)
    );
    const type = nextStatus === "GOAL_SETTING" ? "CYCLE_GOAL_SETTING_OPEN" : "CYCLE_SELF_APPRAISAL_OPEN";
    const deadline = nextStatus === "GOAL_SETTING" ? cycle.goalSettingEnd : cycle.selfAppraisalEnd;
    for (const emp of all) {
      await queueNotification(
        emp.id,
        type,
        { employeeName: emp.name, cycleName: cycle.name, deadline: deadline ?? undefined },
        cycleId
      );
    }
  }

  revalidatePath(`/admin/cycles/${cycleId}`);
  revalidatePath("/admin/cycles");
  return { success: `Cycle advanced to ${nextStatus.replace("_", " ")}.` };
}

/**
 * Scores are computed as soon as the HOD signs off, but stay hidden from the
 * employee (dashboard + history) until explicitly published here. This lets
 * HR/Founder review the whole cycle's results before anyone sees their own.
 */
export async function publishScoresAction(cycleId: number): Promise<ActionState> {
  const session = await requireSession(["HR_ADMIN", "FOUNDER"]);

  const toPublish = await db
    .select()
    .from(quarterlyScores)
    .where(
      and(
        eq(quarterlyScores.cycleId, cycleId),
        eq(quarterlyScores.status, "FINALIZED"),
        eq(quarterlyScores.published, false)
      )
    );

  if (toPublish.length === 0) {
    return { error: "No finalized-but-unpublished scores to publish for this cycle." };
  }

  const now = new Date().toISOString();
  for (const s of toPublish) {
    await db
      .update(quarterlyScores)
      .set({ published: true, publishedAt: now })
      .where(eq(quarterlyScores.id, s.id));
  }

  const cycle = await db.select().from(reviewCycles).where(eq(reviewCycles.id, cycleId)).limit(1);
  for (const s of toPublish) {
    const emp = await db.select().from(employees).where(eq(employees.id, s.employeeId)).limit(1);
    if (emp[0] && cycle[0]) {
      await queueNotification(
        emp[0].id,
        "QUARTER_SCORE_PUBLISHED",
        { employeeName: emp[0].name, cycleName: cycle[0].name, extra: { finalScore: s.finalScore ?? "—" } },
        cycleId
      );
    }
  }

  await audit(session.id, "SCORES_PUBLISHED", "review_cycle", cycleId, { count: toPublish.length });
  revalidatePath(`/admin/cycles/${cycleId}`);
  revalidatePath("/dashboard");
  revalidatePath("/my/history");
  return { success: `Published ${toPublish.length} score(s) for this cycle.` };
}

export async function triggerReminderSweepAction(): Promise<ActionState> {
  await requireSession(["HR_ADMIN", "FOUNDER"]);
  const sweep = await runReminderSweep();
  const flush = await flushQueuedNotifications();
  revalidatePath("/admin/cycles");
  if (!flush.configured) {
    return {
      success: `${sweep.queued} reminder(s) queued. SMTP is not configured yet — configure it in Settings to actually send emails (currently ${flush.skipped} queued unsent).`,
    };
  }
  return { success: `${sweep.queued} reminder(s) queued, ${flush.sent} email(s) sent, ${flush.failed} failed.` };
}
