import { requirePermission } from "@/lib/permissions";
import { getAllCycles, getAllEmployees } from "@/lib/queries";
import CyclePicker from "@/components/cycle-picker";
import ReportBuilder from "./report-builder";

const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Not yet open",
  GOAL_SETTING: "Goal Setting",
  SELF_APPRAISAL: "Self-Appraisal",
  MANAGER_ASSESSMENT: "Manager Assessment",
  HOD_ASSESSMENT: "HOD Assessment",
  COMPLETED: "Completed",
  CLOSED: "Closed",
};

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ cycle?: string }>;
}) {
  await requirePermission("view_reports");
  const allCycles = await getAllCycles();
  const nonDraft = [...allCycles].reverse().filter((c) => c.status !== "DRAFT");
  const { cycle: cycleParam } = await searchParams;
  const selectedCycleId = cycleParam ? Number(cycleParam) : nonDraft[0]?.id;
  const cycle = selectedCycleId ? allCycles.find((c) => c.id === selectedCycleId) ?? null : null;

  const allEmployees = await getAllEmployees();
  const departments = Array.from(new Set(allEmployees.map((e) => e.department))).sort();

  return (
    <div className="space-y-6 w-full" style={{ maxWidth: 768, margin: "0 auto" }}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Reports</h1>
          <p className="text-slate-500 text-sm mt-1">
            Build a CSV for any cycle — pick exactly the columns you need and filter to a
            department or a single employee, or leave everything on for the full sheet.
          </p>
        </div>
        {nonDraft.length > 0 && (
          <CyclePicker
            cycles={nonDraft.map((c) => ({ id: c.id, name: c.name }))}
            selectedId={cycle?.id ?? null}
            basePath="/admin/reports"
            paramName="cycle"
          />
        )}
      </div>

      <div className="card">
        {!cycle ? (
          <p className="text-sm text-slate-500">No cycles yet.</p>
        ) : (
          <>
            <p className="text-xs text-slate-500 mb-4">{STATUS_LABEL[cycle.status] ?? cycle.status}</p>
            <ReportBuilder
              cycleId={cycle.id}
              departments={departments}
              employees={allEmployees.map((e) => ({ id: e.id, name: e.name, department: e.department }))}
            />
          </>
        )}
      </div>
    </div>
  );
}
