"use server";

import Papa from "papaparse";
import { db } from "@/db";
import {
  kpis,
  kpiScores,
  appraisalStages,
  quarterlyScores,
  competencyRatings,
  reviewCycles,
  employees,
} from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { requirePermission } from "@/lib/permissions";
import { validateKpiWeights } from "@/lib/scoring";
import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";

export type ActionState = { error?: string; success?: string };

function refreshPaths() {
  revalidatePath("/admin/requests");
  revalidatePath("/goals");
  revalidatePath("/appraisal/team");
  revalidatePath("/appraisal/hod");
  revalidatePath("/dashboard");
}

async function ensureStageRows(cycleId: number, employeeId: number) {
  for (const stage of ["SELF", "MANAGER", "HOD"] as const) {
    const existing = await db
      .select()
      .from(appraisalStages)
      .where(
        and(
          eq(appraisalStages.cycleId, cycleId),
          eq(appraisalStages.employeeId, employeeId),
          eq(appraisalStages.stage, stage)
        )
      )
      .limit(1);
    if (existing.length === 0) {
      await db.insert(appraisalStages).values({ cycleId, employeeId, stage, status: "PENDING" });
    }
  }
}

// ---------------------------------------------------------------------------
// Bulk upload goals for many employees in one go. Creates DRAFT KPIs from a
// CSV, then auto-submits each affected employee's whole goal set wherever
// their weights already pass the normal rules — everyone else is left as
// DRAFT so they (or admin) can fix the weights and submit manually.
// ---------------------------------------------------------------------------
type BulkGoalRow = {
  employeeEmail: string;
  title: string;
  description?: string;
  category?: string;
  weight: string;
  startDate?: string;
  targetDate?: string;
};

export async function bulkUploadGoalsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requirePermission("bulk_upload_goals");
  const cycleId = Number(formData.get("cycleId"));
  const file = formData.get("file") as File | null;
  if (!Number.isFinite(cycleId) || !cycleId) return { error: "Pick a cycle first." };
  if (!file || file.size === 0) return { error: "Choose a CSV file to import." };

  const cycleRows = await db.select().from(reviewCycles).where(eq(reviewCycles.id, cycleId)).limit(1);
  const cycle = cycleRows[0];
  if (!cycle) return { error: "Cycle not found." };
  if (cycle.status !== "GOAL_SETTING") return { error: `${cycle.name} isn't in Goal Setting right now.` };

  const text = await file.text();
  const parsed = Papa.parse<BulkGoalRow>(text, { header: true, skipEmptyLines: true });
  if (parsed.errors.length > 0) {
    return { error: `CSV parse error: ${parsed.errors[0].message} (row ${parsed.errors[0].row})` };
  }

  const rows = parsed.data.filter((r) => r.employeeEmail && r.title && r.weight);
  if (rows.length === 0) {
    return {
      error:
        "No valid rows found. Expected columns: employeeEmail,title,description,category,weight,startDate,targetDate",
    };
  }

  const allEmployees = await db.select().from(employees);
  const byEmail = new Map(allEmployees.map((e) => [e.email.toLowerCase(), e]));

  let created = 0;
  const unknownEmails = new Set<string>();
  const touchedEmployeeIds = new Set<number>();
  const badWeightRows: string[] = [];

  for (const r of rows) {
    const email = r.employeeEmail.trim().toLowerCase();
    const emp = byEmail.get(email);
    if (!emp) {
      unknownEmails.add(email);
      continue;
    }
    const weight = Number(r.weight);
    if (!Number.isFinite(weight) || weight < cycle.minKpiWeight || weight > cycle.maxKpiWeight) {
      badWeightRows.push(`${r.title} (${email})`);
      continue;
    }
    await db.insert(kpis).values({
      cycleId,
      employeeId: emp.id,
      title: r.title.trim(),
      description: r.description?.trim() || null,
      category: r.category?.trim() || null,
      weight,
      startDate: r.startDate?.trim() || null,
      targetDate: r.targetDate?.trim() || null,
      status: "DRAFT",
    });
    created++;
    touchedEmployeeIds.add(emp.id);
  }

  let submitted = 0;
  const needsAttention: string[] = [];
  for (const employeeId of touchedEmployeeIds) {
    const emp = allEmployees.find((e) => e.id === employeeId)!;
    const existing = await db
      .select()
      .from(kpis)
      .where(and(eq(kpis.employeeId, employeeId), eq(kpis.cycleId, cycleId)));
    const allDraft = existing.every((k) => k.status === "DRAFT");
    if (!allDraft) continue; // already submitted/approved from before — leave alone
    const check = validateKpiWeights(
      existing.map((k) => k.weight),
      cycle.kpiWeightPool,
      cycle.minKpiWeight,
      cycle.maxKpiWeight
    );
    if (check.valid) {
      for (const k of existing) {
        await db.update(kpis).set({ status: "SUBMITTED" }).where(eq(kpis.id, k.id));
      }
      await ensureStageRows(cycleId, employeeId);
      submitted++;
    } else {
      needsAttention.push(emp.name);
    }
  }

  await audit(session.id, "GOALS_BULK_UPLOADED", "review_cycle", cycleId, {
    created,
    submitted,
    rows: rows.length,
  });
  refreshPaths();

  const parts = [`Created ${created} goal${created === 1 ? "" : "s"} across ${touchedEmployeeIds.size} employee(s).`];
  if (submitted > 0) parts.push(`${submitted} employee(s) auto-submitted for approval.`);
  if (needsAttention.length > 0) parts.push(`Needs a weight fix before it can submit: ${needsAttention.join(", ")}.`);
  if (unknownEmails.size > 0) parts.push(`Unknown email(s): ${Array.from(unknownEmails).join(", ")}.`);
  if (badWeightRows.length > 0) {
    parts.push(`Skipped (weight out of ${cycle.minKpiWeight}-${cycle.maxKpiWeight} range): ${badWeightRows.join("; ")}.`);
  }
  return { success: parts.join(" ") };
}

// ---------------------------------------------------------------------------
// Rewrite / delete any employee's goal, at any status — an HR/Founder-level
// override on top of the employee's own edit rights (which lock once a goal
// set is submitted).
// ---------------------------------------------------------------------------
export async function adminRewriteKpiAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requirePermission("override_goals");
  const kpiId = Number(formData.get("kpiId"));
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const weight = Number(formData.get("weight"));
  const startDate = String(formData.get("startDate") || "").trim() || null;
  const targetDate = String(formData.get("targetDate") || "").trim() || null;

  const rows = await db.select().from(kpis).where(eq(kpis.id, kpiId)).limit(1);
  const kpi = rows[0];
  if (!kpi) return { error: "Goal not found." };
  if (!title) return { error: "Title is required." };
  if (!Number.isFinite(weight) || weight < 2 || weight > 20) {
    return { error: "Weight must be between 2 and 20." };
  }
  if (startDate && targetDate && targetDate < startDate) {
    return { error: "Target date can't be before the start date." };
  }

  await db.update(kpis).set({ title, description, weight, startDate, targetDate }).where(eq(kpis.id, kpiId));
  await audit(session.id, "ADMIN_KPI_REWRITTEN", "kpi", kpiId, { title, weight });
  refreshPaths();
  return { success: "Goal updated." };
}

export async function adminDeleteKpiAction(kpiId: number) {
  const session = await requirePermission("override_goals");
  await db.delete(kpiScores).where(eq(kpiScores.kpiId, kpiId));
  await db.delete(kpis).where(eq(kpis.id, kpiId));
  await audit(session.id, "ADMIN_KPI_DELETED", "kpi", kpiId);
  refreshPaths();
}

// ---------------------------------------------------------------------------
// Skip a SELF/MANAGER/HOD stage outright — no ratings entered, just marks it
// done so the process can move on (e.g. the reviewer has left the company).
// ---------------------------------------------------------------------------
export async function adminSkipStageAction(
  cycleId: number,
  employeeId: number,
  stage: "SELF" | "MANAGER" | "HOD"
) {
  const session = await requirePermission("override_evaluations");
  await ensureStageRows(cycleId, employeeId);
  await db
    .update(appraisalStages)
    .set({
      status: "SUBMITTED",
      submittedAt: new Date().toISOString(),
      submittedBy: session.id,
      overallComment: `Skipped by admin (${session.name}) — no ratings entered.`,
    })
    .where(and(eq(appraisalStages.cycleId, cycleId), eq(appraisalStages.employeeId, employeeId), eq(appraisalStages.stage, stage)));
  await audit(session.id, "ADMIN_STAGE_SKIPPED", "employee", employeeId, { cycleId, stage });
  refreshPaths();
}

// ---------------------------------------------------------------------------
// Revert or reject a goal set or an evaluation stage at any point — even
// after downstream stages have already moved. Goals go back to REVERTED
// (editable by the employee again). A SELF/MANAGER/HOD stage goes back to
// PENDING; if that undoes a stage the quarterly score was already finalized
// from, the stale score is cleared too so nothing stale lingers.
// ---------------------------------------------------------------------------
export async function adminRevertGoalsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requirePermission("override_goals");
  const employeeId = Number(formData.get("employeeId"));
  const cycleId = Number(formData.get("cycleId"));
  const remark = String(formData.get("remark") || "").trim();
  if (!remark) return { error: "A remark is required." };

  await db
    .update(kpis)
    .set({ status: "REVERTED", lmComment: remark, decidedAt: new Date().toISOString(), decidedBy: session.id })
    .where(and(eq(kpis.employeeId, employeeId), eq(kpis.cycleId, cycleId)));

  await audit(session.id, "ADMIN_GOALS_REVERTED", "employee", employeeId, { cycleId, remark });
  refreshPaths();
  return { success: "Goals sent back to the employee for revision." };
}

export async function adminRevertStageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requirePermission("override_evaluations");
  const employeeId = Number(formData.get("employeeId"));
  const cycleId = Number(formData.get("cycleId"));
  const stage = String(formData.get("stage") || "") as "SELF" | "MANAGER" | "HOD";
  const remark = String(formData.get("remark") || "").trim();
  if (!["SELF", "MANAGER", "HOD"].includes(stage)) return { error: "Invalid stage." };
  if (!remark) return { error: "A remark is required." };

  await db
    .update(appraisalStages)
    .set({
      status: "PENDING",
      submittedAt: null,
      submittedBy: null,
      overallComment: `Reverted by admin (${session.name}): ${remark}`,
    })
    .where(and(eq(appraisalStages.cycleId, cycleId), eq(appraisalStages.employeeId, employeeId), eq(appraisalStages.stage, stage)));

  // A revert past HOD sign-off (or a manager stage that had auto-finalized
  // because LM===HOD) can leave a stale finalized score behind — clear it.
  if (stage === "HOD" || stage === "MANAGER") {
    await db
      .delete(quarterlyScores)
      .where(and(eq(quarterlyScores.cycleId, cycleId), eq(quarterlyScores.employeeId, employeeId)));
  }

  await audit(session.id, "ADMIN_STAGE_REVERTED", "employee", employeeId, { cycleId, stage, remark });
  refreshPaths();
  return { success: `${stage} stage reverted — back to pending.` };
}

// ---------------------------------------------------------------------------
// Delete the complete evaluation for a cycle (all self/manager/HOD ratings +
// competency ratings + the finalized score) and reset the three stages back
// to PENDING, so the process can be reinitiated from Self-Appraisal — while
// the underlying (already-approved) goals stay exactly as they are.
// ---------------------------------------------------------------------------
export async function adminDeleteEvaluationAction(cycleId: number, employeeId: number) {
  const session = await requirePermission("override_evaluations");

  const empKpis = await db.select().from(kpis).where(and(eq(kpis.employeeId, employeeId), eq(kpis.cycleId, cycleId)));
  const kpiIds = empKpis.map((k) => k.id);
  if (kpiIds.length > 0) {
    await db.delete(kpiScores).where(inArray(kpiScores.kpiId, kpiIds));
  }
  await db
    .delete(competencyRatings)
    .where(and(eq(competencyRatings.cycleId, cycleId), eq(competencyRatings.employeeId, employeeId)));
  await db
    .update(appraisalStages)
    .set({ status: "PENDING", submittedAt: null, submittedBy: null, overallComment: null })
    .where(and(eq(appraisalStages.cycleId, cycleId), eq(appraisalStages.employeeId, employeeId)));
  await db
    .delete(quarterlyScores)
    .where(and(eq(quarterlyScores.cycleId, cycleId), eq(quarterlyScores.employeeId, employeeId)));

  await audit(session.id, "ADMIN_EVALUATION_DELETED", "employee", employeeId, { cycleId });
  refreshPaths();
}

// ---------------------------------------------------------------------------
// Delete the goal set for a cycle entirely (and everything downstream of it,
// since ratings on deleted goals make no sense) and reset the employee to a
// blank slate so goal-setting can be reinitiated from scratch.
// ---------------------------------------------------------------------------
export async function adminDeleteGoalsAction(cycleId: number, employeeId: number) {
  const session = await requirePermission("override_goals");

  const empKpis = await db.select().from(kpis).where(and(eq(kpis.employeeId, employeeId), eq(kpis.cycleId, cycleId)));
  const kpiIds = empKpis.map((k) => k.id);
  if (kpiIds.length > 0) {
    await db.delete(kpiScores).where(inArray(kpiScores.kpiId, kpiIds));
  }
  await db.delete(kpis).where(and(eq(kpis.employeeId, employeeId), eq(kpis.cycleId, cycleId)));
  await db
    .delete(competencyRatings)
    .where(and(eq(competencyRatings.cycleId, cycleId), eq(competencyRatings.employeeId, employeeId)));
  await db
    .delete(appraisalStages)
    .where(and(eq(appraisalStages.cycleId, cycleId), eq(appraisalStages.employeeId, employeeId)));
  await db
    .delete(quarterlyScores)
    .where(and(eq(quarterlyScores.cycleId, cycleId), eq(quarterlyScores.employeeId, employeeId)));

  await audit(session.id, "ADMIN_GOALS_DELETED", "employee", employeeId, { cycleId });
  refreshPaths();
}
