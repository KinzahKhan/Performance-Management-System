"use server";

import { db } from "@/db";
import { kpis, reviewCycles, appraisalStages, employees } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { requireSession } from "@/lib/guard";
import { validateKpiWeights } from "@/lib/scoring";
import { isEligibleForCycle } from "@/lib/eligibility";
import { isPastDeadline, deadlineMessage } from "@/lib/deadlines";
import { audit } from "@/lib/audit";
import { poolApprovedGoalsIntoLibrary } from "@/actions/goal-library";
import { revalidatePath } from "next/cache";

export type GoalFormState = { error?: string; success?: string };

async function getOpenGoalCycle() {
  const rows = await db
    .select()
    .from(reviewCycles)
    .where(eq(reviewCycles.status, "GOAL_SETTING"))
    .limit(1);
  return rows[0] ?? null;
}

export async function addKpiAction(
  _prev: GoalFormState,
  formData: FormData
): Promise<GoalFormState> {
  const session = await requireSession();
  const cycle = await getOpenGoalCycle();
  if (!cycle) return { error: "Goal setting is not currently open." };
  if (!isEligibleForCycle(session, cycle)) {
    return { error: "You're not eligible for this cycle (you joined after the eligibility cutoff)." };
  }
  if (session.role !== "FOUNDER" && isPastDeadline(cycle.goalSettingEnd)) {
    return { error: deadlineMessage("Goal setting", cycle.goalSettingEnd!) };
  }

  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const weight = Number(formData.get("weight"));
  const startDate = String(formData.get("startDate") || "").trim() || null;
  const targetDate = String(formData.get("targetDate") || "").trim() || null;

  if (!title) return { error: "KPI title is required." };
  if (!Number.isFinite(weight) || weight < cycle.minKpiWeight || weight > cycle.maxKpiWeight) {
    return { error: `Weight must be between ${cycle.minKpiWeight} and ${cycle.maxKpiWeight}.` };
  }
  if (startDate && targetDate && targetDate < startDate) {
    return { error: "Target date can't be before the start date." };
  }

  await db.insert(kpis).values({
    cycleId: cycle.id,
    employeeId: session.id,
    title,
    description,
    weight,
    startDate,
    targetDate,
    status: "DRAFT",
  });
  await audit(session.id, "KPI_ADDED", "kpi", undefined, { title, weight, cycleId: cycle.id });
  revalidatePath("/goals");
  return { success: "KPI added." };
}

/**
 * Not every quarter needs a from-scratch goal set — an ongoing goal from the
 * most recent prior cycle can simply carry forward as a starting point for
 * this one (skipping anything already completed, and anything the employee
 * already re-added by title). Purely optional: adding brand-new goals for
 * the quarter, on top of or instead of this, is never required.
 */
export async function carryForwardGoalsAction(): Promise<GoalFormState> {
  const session = await requireSession();
  const cycle = await getOpenGoalCycle();
  if (!cycle) return { error: "Goal setting is not currently open." };
  if (session.role !== "FOUNDER" && isPastDeadline(cycle.goalSettingEnd)) {
    return { error: deadlineMessage("Goal setting", cycle.goalSettingEnd!) };
  }

  const allCycles = await db.select().from(reviewCycles);
  const priorCycle = allCycles
    .filter((c) => c.id !== cycle.id && (c.year < cycle.year || (c.year === cycle.year && c.quarter < cycle.quarter)))
    .sort((a, b) => b.year - a.year || b.quarter - a.quarter)[0];
  if (!priorCycle) return { error: "No prior cycle found to carry goals forward from." };

  const priorKpis = await db
    .select()
    .from(kpis)
    .where(
      and(
        eq(kpis.employeeId, session.id),
        eq(kpis.cycleId, priorCycle.id),
        eq(kpis.status, "APPROVED"),
        eq(kpis.lifecycleStatus, "ONGOING")
      )
    );
  if (priorKpis.length === 0) {
    return { error: `No ongoing goals found from ${priorCycle.name} to carry forward.` };
  }

  const existing = await db
    .select()
    .from(kpis)
    .where(and(eq(kpis.employeeId, session.id), eq(kpis.cycleId, cycle.id)));
  const existingTitles = new Set(existing.map((k) => k.title.trim().toLowerCase()));

  let added = 0;
  for (const k of priorKpis) {
    if (existingTitles.has(k.title.trim().toLowerCase())) continue;
    await db.insert(kpis).values({
      cycleId: cycle.id,
      employeeId: session.id,
      title: k.title,
      description: k.description,
      category: k.category,
      weight: k.weight,
      targetDescription: k.targetDescription,
      startDate: k.startDate,
      targetDate: k.targetDate,
      status: "DRAFT",
    });
    added++;
  }
  if (added === 0) return { error: "Those goals are already in this quarter's list." };

  await audit(session.id, "GOALS_CARRIED_FORWARD", "review_cycle", cycle.id, { from: priorCycle.name, count: added });
  revalidatePath("/goals");
  return { success: `Carried forward ${added} ongoing goal${added === 1 ? "" : "s"} from ${priorCycle.name} — review and submit when ready.` };
}

// Both a rejected and a reverted goal set go back to the employee to fix —
// "Reject" and "Revert" differ in severity/wording, not in whether the
// employee can still edit and resubmit.
const EDITABLE_KPI_STATUSES = ["DRAFT", "REVERTED", "REJECTED"] as const;

export async function updateKpiAction(
  _prev: GoalFormState,
  formData: FormData
): Promise<GoalFormState> {
  const session = await requireSession();
  const kpiId = Number(formData.get("kpiId"));
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const weight = Number(formData.get("weight"));
  const startDate = String(formData.get("startDate") || "").trim() || null;
  const targetDate = String(formData.get("targetDate") || "").trim() || null;

  const rows = await db.select().from(kpis).where(eq(kpis.id, kpiId)).limit(1);
  const kpi = rows[0];
  if (!kpi || kpi.employeeId !== session.id) return { error: "KPI not found." };
  if (!(EDITABLE_KPI_STATUSES as readonly string[]).includes(kpi.status)) {
    return { error: "This KPI can no longer be edited." };
  }

  const cycle = await getOpenGoalCycle();
  if (!cycle || cycle.id !== kpi.cycleId) return { error: "Goal setting is not currently open." };
  if (session.role !== "FOUNDER" && isPastDeadline(cycle.goalSettingEnd)) {
    return { error: deadlineMessage("Goal setting", cycle.goalSettingEnd!) };
  }

  if (!title) return { error: "KPI title is required." };
  if (!Number.isFinite(weight) || weight < cycle.minKpiWeight || weight > cycle.maxKpiWeight) {
    return { error: `Weight must be between ${cycle.minKpiWeight} and ${cycle.maxKpiWeight}.` };
  }
  if (startDate && targetDate && targetDate < startDate) {
    return { error: "Target date can't be before the start date." };
  }

  await db.update(kpis).set({ title, description, weight, startDate, targetDate }).where(eq(kpis.id, kpiId));
  await audit(session.id, "KPI_UPDATED", "kpi", kpiId, { title, weight });
  revalidatePath("/goals");
  return { success: "KPI updated." };
}

export async function deleteKpiAction(kpiId: number) {
  const session = await requireSession();
  const rows = await db.select().from(kpis).where(eq(kpis.id, kpiId)).limit(1);
  const kpi = rows[0];
  if (!kpi || kpi.employeeId !== session.id) return;
  if (!(EDITABLE_KPI_STATUSES as readonly string[]).includes(kpi.status)) return;
  await db.delete(kpis).where(eq(kpis.id, kpiId));
  revalidatePath("/goals");
}

export async function submitGoalsAction(): Promise<GoalFormState> {
  const session = await requireSession();
  const cycle = await getOpenGoalCycle();
  if (!cycle) return { error: "Goal setting is not currently open." };
  if (!isEligibleForCycle(session, cycle)) {
    return { error: "You're not eligible for this cycle (you joined after the eligibility cutoff)." };
  }
  if (session.role !== "FOUNDER" && isPastDeadline(cycle.goalSettingEnd)) {
    return { error: deadlineMessage("Goal setting", cycle.goalSettingEnd!) };
  }

  const existing = await db
    .select()
    .from(kpis)
    .where(and(eq(kpis.employeeId, session.id), eq(kpis.cycleId, cycle.id)));

  const check = validateKpiWeights(
    existing.map((k) => k.weight),
    cycle.kpiWeightPool,
    cycle.minKpiWeight,
    cycle.maxKpiWeight
  );
  if (!check.valid) return { error: check.error };
  if (existing.length === 0) return { error: "Add at least one KPI first." };

  for (const k of existing) {
    await db.update(kpis).set({ status: "SUBMITTED" }).where(eq(kpis.id, k.id));
  }

  // Ensure appraisal stage rows exist for the downstream cascade.
  for (const stage of ["SELF", "MANAGER", "HOD"] as const) {
    const existingStage = await db
      .select()
      .from(appraisalStages)
      .where(
        and(
          eq(appraisalStages.cycleId, cycle.id),
          eq(appraisalStages.employeeId, session.id),
          eq(appraisalStages.stage, stage)
        )
      )
      .limit(1);
    if (existingStage.length === 0) {
      await db.insert(appraisalStages).values({
        cycleId: cycle.id,
        employeeId: session.id,
        stage,
        status: "PENDING",
      });
    }
  }

  await audit(session.id, "GOALS_SUBMITTED", "review_cycle", cycle.id);
  revalidatePath("/goals");
  return { success: "Goals submitted for approval." };
}

export type GoalDecision = "APPROVED" | "REJECTED" | "REVERTED";

/**
 * Approve, reject, or revert an employee's whole submitted goal set for a
 * cycle. A remark is mandatory for all three decisions — it's what the
 * employee sees explaining the outcome. Reject/Revert both hand the KPIs
 * back to the employee as editable (see EDITABLE_KPI_STATUSES above).
 */
export async function decideKpisAction(
  _prev: GoalFormState,
  formData: FormData
): Promise<GoalFormState> {
  const session = await requireSession(["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"]);
  const employeeId = Number(formData.get("employeeId"));
  const cycleId = Number(formData.get("cycleId"));
  const decision = String(formData.get("decision") || "") as GoalDecision;
  const remark = String(formData.get("remark") || "").trim();

  if (!["APPROVED", "REJECTED", "REVERTED"].includes(decision)) {
    return { error: "Invalid decision." };
  }
  if (!remark) {
    return { error: "A remark is required to approve, reject, or revert a goal set." };
  }

  await db
    .update(kpis)
    .set({ status: decision, lmComment: remark, decidedAt: new Date().toISOString(), decidedBy: session.id })
    .where(and(eq(kpis.employeeId, employeeId), eq(kpis.cycleId, cycleId)));

  // Pool newly-approved goals into the library for future reference — pending
  // review by HR/HOD/LM before they're pickable in a future quarter's form.
  if (decision === "APPROVED") {
    const emp = await db.select().from(employees).where(eq(employees.id, employeeId)).limit(1);
    if (emp[0]) {
      const approvedKpis = await db
        .select()
        .from(kpis)
        .where(and(eq(kpis.employeeId, employeeId), eq(kpis.cycleId, cycleId)));
      await poolApprovedGoalsIntoLibrary(
        session.id,
        emp[0].department,
        emp[0].name,
        approvedKpis.map((k) => ({ id: k.id, title: k.title, description: k.description, weight: k.weight }))
      );
    }
  }

  await audit(session.id, `KPIS_${decision}`, "employee", employeeId, { cycleId, remark });
  revalidatePath("/appraisal/team");
  revalidatePath("/goals");
  revalidatePath("/goal-library/review");
  return { success: `Goals ${decision.toLowerCase()}.` };
}
