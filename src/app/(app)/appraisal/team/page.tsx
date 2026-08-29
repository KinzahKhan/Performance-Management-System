import { requireSession } from "@/lib/guard";
import { getCurrentCycles, getDirectReports, getAllStages } from "@/lib/queries";
import { db } from "@/db";
import { kpis } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import GoalApprovalPanel from "./goal-approval-panel";
import { EmployeeStatusList, type StatusRow } from "@/components/employee-status-list";

export default async function TeamReviewsPage() {
  const session = await requireSession(["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"]);
  const cycles = await getCurrentCycles();
  const cycle = cycles.find((c) => c.status === "MANAGER_ASSESSMENT" || c.status === "SELF_APPRAISAL") ?? cycles[0];
  const goalCycle = cycles.find((c) => c.status === "GOAL_SETTING");

  const reports = await getDirectReports(session.id);
  const stages = cycle ? await getAllStages(cycle.id) : [];

  const pendingApprovalKpis = goalCycle
    ? await db
        .select()
        .from(kpis)
        .where(
          and(
            eq(kpis.cycleId, goalCycle.id),
            eq(kpis.status, "SUBMITTED"),
            inArray(
              kpis.employeeId,
              reports.map((r) => r.id)
            )
          )
        )
    : [];

  const pendingByEmployee = new Map<number, typeof pendingApprovalKpis>();
  for (const k of pendingApprovalKpis) {
    const arr = pendingByEmployee.get(k.employeeId) ?? [];
    arr.push(k);
    pendingByEmployee.set(k.employeeId, arr);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Team Reviews</h1>
        <p className="text-slate-500 text-sm mt-1">
          Direct reports and the status of their appraisal for {cycle?.name ?? "the current cycle"}.
        </p>
      </div>

      {goalCycle && pendingByEmployee.size > 0 && (
        <div className="card border-amber-300 bg-amber-50">
          <p className="font-medium text-amber-900 mb-3">
            Goal approvals pending — {goalCycle.name}
          </p>
          <GoalApprovalPanel
            cycleId={goalCycle.id}
            employees={reports
              .filter((r) => pendingByEmployee.has(r.id))
              .map((r) => ({
                id: r.id,
                name: r.name,
                kpis: (pendingByEmployee.get(r.id) ?? []).map((k) => ({
                  id: k.id,
                  title: k.title,
                  weight: k.weight,
                })),
              }))}
          />
        </div>
      )}

      {reports.length === 0 ? (
        <div className="card">
          <p className="text-sm text-slate-500">You have no direct reports.</p>
        </div>
      ) : (
        <EmployeeStatusList
          rows={reports.map((r): StatusRow => {
            const self = stages.find((s) => s.employeeId === r.id && s.stage === "SELF");
            const mgr = stages.find((s) => s.employeeId === r.id && s.stage === "MANAGER");
            const canAssess = self?.status === "SUBMITTED";
            const mgrDone = mgr?.status === "SUBMITTED";
            return {
              id: r.id,
              name: r.name,
              title: r.title,
              avatarUrl: r.avatarUrl,
              columns: [
                { label: "Self-Appraisal", status: self?.status ?? "PENDING" },
                { label: "Manager Assessment", status: mgr?.status ?? "PENDING" },
              ],
              state: mgrDone ? "done" : canAssess ? "action" : "waiting",
              action:
                cycle && canAssess && !mgrDone
                  ? { label: "Assess →", href: `/appraisal/team/${r.id}?cycle=${cycle.id}` }
                  : mgrDone && cycle
                  ? { label: "View →", href: `/appraisal/team/${r.id}?cycle=${cycle.id}` }
                  : null,
            };
          })}
        />
      )}
    </div>
  );
}
