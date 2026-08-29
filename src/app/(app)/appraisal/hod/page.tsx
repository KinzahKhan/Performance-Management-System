import { requireSession } from "@/lib/guard";
import { getCurrentCycles, getDepartmentReports, getAllStages } from "@/lib/queries";
import { EmployeeStatusList, type StatusRow } from "@/components/employee-status-list";

export default async function HodSignoffPage() {
  const session = await requireSession(["HOD", "HR_ADMIN", "FOUNDER"]);
  const cycles = await getCurrentCycles();
  const cycle =
    cycles.find((c) => c.status === "HOD_ASSESSMENT" || c.status === "MANAGER_ASSESSMENT") ?? cycles[0];

  const reports = await getDepartmentReports(session.id);
  const stages = cycle ? await getAllStages(cycle.id) : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">HOD Sign-off</h1>
        <p className="text-slate-500 text-sm mt-1">
          Department-wide appraisal status for {cycle?.name ?? "the current cycle"}.
        </p>
      </div>

      {reports.length === 0 ? (
        <div className="card">
          <p className="text-sm text-slate-500">No employees report to you.</p>
        </div>
      ) : (
        <EmployeeStatusList
          rows={reports.map((r): StatusRow => {
            const mgr = stages.find((s) => s.employeeId === r.id && s.stage === "MANAGER");
            const hod = stages.find((s) => s.employeeId === r.id && s.stage === "HOD");
            const canAssess = mgr?.status === "SUBMITTED";
            const hodDone = hod?.status === "SUBMITTED";
            return {
              id: r.id,
              name: r.name,
              title: r.title,
              avatarUrl: r.avatarUrl,
              columns: [
                { label: "Manager Assessment", status: mgr?.status ?? "PENDING" },
                { label: "HOD Sign-off", status: hod?.status ?? "PENDING" },
              ],
              state: hodDone ? "done" : canAssess ? "action" : "waiting",
              action:
                cycle && canAssess
                  ? {
                      label: hodDone ? "View →" : "Sign off →",
                      href: `/appraisal/hod/${r.id}?cycle=${cycle.id}`,
                    }
                  : null,
            };
          })}
        />
      )}
    </div>
  );
}
