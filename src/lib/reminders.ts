import { db } from "@/db";
import {
  reviewCycles,
  employees,
  kpis,
  appraisalStages,
  notifications,
} from "@/db/schema";
import { and, eq, gte, sql } from "drizzle-orm";
import { queueNotification } from "./notify";
import { isEligibleForCycle } from "./eligibility";

type StageWindow = {
  stage: "GOAL_SETTING" | "SELF" | "MANAGER" | "HOD";
  start: string | null;
  end: string | null;
};

function stageWindows(cycle: typeof reviewCycles.$inferSelect): StageWindow[] {
  return [
    {
      stage: "GOAL_SETTING",
      start: cycle.goalSettingStart,
      end: cycle.goalSettingEnd,
    },
    {
      stage: "SELF",
      start: cycle.selfAppraisalStart,
      end: cycle.selfAppraisalEnd,
    },
    {
      stage: "MANAGER",
      start: cycle.managerAssessmentStart,
      end: cycle.managerAssessmentEnd,
    },
    { stage: "HOD", start: cycle.hodAssessmentStart, end: cycle.hodAssessmentEnd },
  ];
}

function daysBetween(a: Date, b: Date) {
  const ms = a.setHours(0, 0, 0, 0) - b.setHours(0, 0, 0, 0);
  return Math.round(ms / 86400000);
}

async function alreadyNotifiedToday(
  employeeId: number,
  cycleId: number,
  type: string
) {
  const today = new Date().toISOString().slice(0, 10);
  const rows = await db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.toEmployeeId, employeeId),
        eq(notifications.relatedCycleId, cycleId),
        eq(notifications.type, type),
        gte(notifications.createdAt, today)
      )
    )
    .limit(1);
  return rows.length > 0;
}

/**
 * Scans all cycles that aren't closed, checks each stage window against
 * today's date, and queues reminder emails to whoever hasn't completed
 * their action yet (T-3, T-1, and overdue). Idempotent per day.
 */
export async function runReminderSweep() {
  const cycles = await db
    .select()
    .from(reviewCycles)
    .where(
      sql`${reviewCycles.status} NOT IN ('DRAFT','COMPLETED','CLOSED')`
    );

  const allEmployees = await db.select().from(employees).where(eq(employees.active, true));
  let queued = 0;

  for (const cycle of cycles) {
    const today = new Date();
    for (const win of stageWindows(cycle)) {
      if (!win.end) continue;
      const end = new Date(win.end);
      const daysLeft = daysBetween(new Date(end), new Date(today));

      const shouldNudge = daysLeft === 3 || daysLeft === 1 || daysLeft < 0;
      if (!shouldNudge) continue;

      const notifType = daysLeft < 0 ? "DEADLINE_OVERDUE" : "DEADLINE_REMINDER";

      for (const emp of allEmployees) {
        const pending = await isPendingForStage(emp, cycle, win.stage);
        if (!pending) continue;
        if (await alreadyNotifiedToday(emp.id, cycle.id, notifType)) continue;

        await queueNotification(
          emp.id,
          notifType,
          {
            employeeName: emp.name,
            cycleName: cycle.name,
            deadline: win.end ?? undefined,
            daysLeft: Math.max(daysLeft, 0),
          },
          cycle.id
        );
        queued++;
      }
    }
  }

  return { queued, cyclesScanned: cycles.length };
}

async function isPendingForStage(
  emp: typeof employees.$inferSelect,
  cycle: typeof reviewCycles.$inferSelect,
  stage: StageWindow["stage"]
): Promise<boolean> {
  if (stage === "GOAL_SETTING") {
    if (!isEligibleForCycle(emp, cycle)) return false;
    const rows = await db
      .select()
      .from(kpis)
      .where(and(eq(kpis.cycleId, cycle.id), eq(kpis.employeeId, emp.id)));
    const submitted = rows.filter((r) => r.status !== "DRAFT");
    return submitted.length === 0;
  }

  if (stage === "SELF") {
    if (emp.role === "FOUNDER") return false;
    if (!isEligibleForCycle(emp, cycle)) return false;
    return await stageIncomplete(cycle.id, emp.id, "SELF");
  }
  if (stage === "MANAGER") {
    // Only nudge people who manage at least one eligible direct report in this cycle.
    const reports = (
      await db.select().from(employees).where(eq(employees.managerId, emp.id))
    ).filter((r) => isEligibleForCycle(r, cycle));
    if (reports.length === 0) return false;
    for (const r of reports) {
      if (await stageIncomplete(cycle.id, r.id, "MANAGER")) return true;
    }
    return false;
  }
  if (stage === "HOD") {
    const reports = (
      await db.select().from(employees).where(eq(employees.hodId, emp.id))
    ).filter((r) => isEligibleForCycle(r, cycle));
    if (reports.length === 0) return false;
    for (const r of reports) {
      if (await stageIncomplete(cycle.id, r.id, "HOD")) return true;
    }
    return false;
  }
  return false;
}

async function stageIncomplete(
  cycleId: number,
  employeeId: number,
  stage: "SELF" | "MANAGER" | "HOD"
) {
  const rows = await db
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
  const row = rows[0];
  return !row || row.status !== "SUBMITTED";
}
