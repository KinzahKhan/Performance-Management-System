import { db } from "@/db";
import {
  reviewCycles,
  employees,
  kpis,
  appraisalStages,
  quarterlyScores,
  annualReviews,
} from "@/db/schema";
import { and, eq, sql, inArray } from "drizzle-orm";

export async function getCurrentCycles() {
  return db
    .select()
    .from(reviewCycles)
    .where(sql`${reviewCycles.status} NOT IN ('DRAFT','CLOSED')`)
    .orderBy(reviewCycles.year, reviewCycles.quarter);
}

export async function getAllCycles() {
  return db.select().from(reviewCycles).orderBy(reviewCycles.year, reviewCycles.quarter);
}

export async function getCycle(id: number) {
  const rows = await db.select().from(reviewCycles).where(eq(reviewCycles.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getEmployee(id: number) {
  const rows = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getDirectReports(managerId: number) {
  return db.select().from(employees).where(and(eq(employees.managerId, managerId), eq(employees.active, true)));
}

export async function getDepartmentReports(hodId: number) {
  return db.select().from(employees).where(and(eq(employees.hodId, hodId), eq(employees.active, true)));
}

export async function getKpisForEmployeeCycle(employeeId: number, cycleId: number) {
  return db.select().from(kpis).where(and(eq(kpis.employeeId, employeeId), eq(kpis.cycleId, cycleId)));
}

export async function getStage(employeeId: number, cycleId: number, stage: "SELF" | "MANAGER" | "HOD") {
  const rows = await db
    .select()
    .from(appraisalStages)
    .where(
      and(
        eq(appraisalStages.employeeId, employeeId),
        eq(appraisalStages.cycleId, cycleId),
        eq(appraisalStages.stage, stage)
      )
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getAllStages(cycleId: number) {
  return db.select().from(appraisalStages).where(eq(appraisalStages.cycleId, cycleId));
}

export async function getQuarterlyScore(employeeId: number, cycleId: number) {
  const rows = await db
    .select()
    .from(quarterlyScores)
    .where(and(eq(quarterlyScores.employeeId, employeeId), eq(quarterlyScores.cycleId, cycleId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getMyQuarterlyHistory(employeeId: number) {
  const scores = await db
    .select()
    .from(quarterlyScores)
    .where(eq(quarterlyScores.employeeId, employeeId));
  const cycleIds = scores.map((s) => s.cycleId);
  const cycles = cycleIds.length
    ? await db.select().from(reviewCycles).where(inArray(reviewCycles.id, cycleIds))
    : [];
  const cycleMap = new Map(cycles.map((c) => [c.id, c]));
  return scores
    .map((s) => ({ score: s, cycle: cycleMap.get(s.cycleId) }))
    .filter((r) => r.cycle)
    .sort((a, b) => (a.cycle!.year - b.cycle!.year) || (a.cycle!.quarter - b.cycle!.quarter));
}

export async function getMyAnnualReviews(employeeId: number) {
  return db.select().from(annualReviews).where(eq(annualReviews.employeeId, employeeId));
}

export async function getAllEmployees() {
  return db.select().from(employees).orderBy(employees.department, employees.name);
}
