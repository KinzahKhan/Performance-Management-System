import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { db } from "@/db";
import { employees, kpis, kpiScores, appraisalStages, quarterlyScores, reviewCycles } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import Papa from "papaparse";
import { REPORT_COLUMNS, REPORT_COLUMN_KEYS, type ReportColumnKey } from "@/lib/report-columns";

/**
 * The whole cycle — goals, weights, approval status, the self/manager/HOD
 * comment + rating trail, and the resulting scores — as one flat CSV sheet,
 * one row per goal, so it can be opened straight in Excel/Sheets instead of
 * stitched together from Team Reviews / HOD Sign-off / Founder Summary by
 * hand.
 *
 * GET /api/reports/export?cycleId=5
 *   &columns=cycle,employee,...   (optional — comma-separated column keys,
 *                                  see src/lib/report-columns.ts; defaults to all)
 *   &department=Engineering       (optional)
 *   &employeeId=12                (optional)
 */
export async function GET(req: NextRequest) {
  await requirePermission("view_reports");

  const cycleIdParam = req.nextUrl.searchParams.get("cycleId");
  const cycleId = cycleIdParam ? Number(cycleIdParam) : NaN;
  if (!Number.isFinite(cycleId)) {
    return NextResponse.json({ error: "cycleId is required." }, { status: 400 });
  }

  const departmentFilter = req.nextUrl.searchParams.get("department")?.trim() || null;
  const employeeIdParam = req.nextUrl.searchParams.get("employeeId");
  const employeeIdFilter = employeeIdParam ? Number(employeeIdParam) : null;

  const columnsParam = req.nextUrl.searchParams.get("columns");
  const validKeys = new Set<string>(REPORT_COLUMN_KEYS);
  const requestedKeys = columnsParam
    ? (columnsParam.split(",").filter((k) => validKeys.has(k)) as ReportColumnKey[])
    : REPORT_COLUMN_KEYS;
  const activeKeys = requestedKeys.length > 0 ? requestedKeys : REPORT_COLUMN_KEYS;

  const cycleRows = await db.select().from(reviewCycles).where(eq(reviewCycles.id, cycleId)).limit(1);
  const cycle = cycleRows[0];
  if (!cycle) return NextResponse.json({ error: "Cycle not found." }, { status: 404 });

  const allEmployees = await db.select().from(employees);
  const employeeById = new Map(allEmployees.map((e) => [e.id, e]));

  let cycleKpis = await db.select().from(kpis).where(eq(kpis.cycleId, cycleId));
  if (departmentFilter) {
    cycleKpis = cycleKpis.filter((k) => employeeById.get(k.employeeId)?.department === departmentFilter);
  }
  if (employeeIdFilter && Number.isFinite(employeeIdFilter)) {
    cycleKpis = cycleKpis.filter((k) => k.employeeId === employeeIdFilter);
  }

  const kpiIds = cycleKpis.map((k) => k.id);
  const scores = kpiIds.length ? await db.select().from(kpiScores).where(inArray(kpiScores.kpiId, kpiIds)) : [];
  const scoreByKpi = new Map(scores.map((s) => [s.kpiId, s]));

  const stages = await db.select().from(appraisalStages).where(eq(appraisalStages.cycleId, cycleId));
  const stageFor = (employeeId: number, stage: "SELF" | "MANAGER" | "HOD") =>
    stages.find((s) => s.employeeId === employeeId && s.stage === stage) ?? null;

  const qScores = await db.select().from(quarterlyScores).where(eq(quarterlyScores.cycleId, cycleId));
  const qScoreByEmployee = new Map(qScores.map((s) => [s.employeeId, s]));

  const columnLabel = new Map(REPORT_COLUMNS.map((c) => [c.key, c.label]));

  const rows = cycleKpis.map((k) => {
    const emp = employeeById.get(k.employeeId);
    const ks = scoreByKpi.get(k.id);
    const self = stageFor(k.employeeId, "SELF");
    const manager = stageFor(k.employeeId, "MANAGER");
    const hod = stageFor(k.employeeId, "HOD");
    const q = qScoreByEmployee.get(k.employeeId);

    const full: Record<ReportColumnKey, string | number> = {
      cycle: cycle.name,
      employee: emp?.name ?? `#${k.employeeId}`,
      department: emp?.department ?? "",
      title: emp?.title ?? "",
      goal: k.title,
      weight: k.weight,
      goalStatus: k.status,
      goalLifecycle: k.lifecycleStatus,
      lmComment: k.lmComment ?? "",
      startDate: k.startDate ?? "",
      targetDate: k.targetDate ?? "",
      selfRating: ks?.selfRating ?? "",
      selfComment: ks?.selfComment ?? "",
      managerRating: ks?.managerRating ?? "",
      managerComment: ks?.managerComment ?? "",
      hodRating: ks?.hodRating ?? "",
      hodComment: ks?.hodComment ?? "",
      selfRemarks: self?.overallComment ?? "",
      managerRemarks: manager?.overallComment ?? "",
      hodRemarks: hod?.overallComment ?? "",
      kpiScore: q?.kpiScore ?? "",
      competencyScore: q?.competencyScore ?? "",
      finalScore: q?.finalScore ?? "",
      scoreStatus: q?.status ?? "",
      published: q?.published ? "Yes" : "No",
    };

    const row: Record<string, string | number> = {};
    for (const key of activeKeys) {
      row[columnLabel.get(key)!] = full[key];
    }
    return row;
  });

  const columnLabels = activeKeys.map((key) => columnLabel.get(key)!);
  const csv = Papa.unparse(rows, { columns: columnLabels });
  const filename = `${cycle.name.replace(/\s+/g, "_")}_report.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
