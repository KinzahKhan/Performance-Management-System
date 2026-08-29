import { db } from "@/db";
import { goalLibrary, employees } from "@/db/schema";
import { asc } from "drizzle-orm";
import { requirePermission } from "@/lib/permissions";
import { LibraryReviewRow } from "@/components/library-review-row";
import GoalForm from "./goal-form";
import GoalRow from "./goal-row";
import LibraryImportForm from "./import-form";

export default async function GoalLibraryPage() {
  await requirePermission("manage_goal_library");
  const allItems = await db.select().from(goalLibrary).orderBy(asc(goalLibrary.title));
  const pending = allItems.filter((i) => i.status === "PENDING_REVIEW");
  const published = allItems.filter((i) => i.status !== "PENDING_REVIEW" && i.status !== "REJECTED");
  const allEmployees = await db.select().from(employees);
  const departments = Array.from(new Set(allEmployees.map((e) => e.department))).sort();
  const canManage = true;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Goal Library</h1>
        <p className="text-slate-500 text-sm mt-1">
          Reusable KPI templates employees can pick from during goal setting instead of writing
          every goal from scratch. Scope a goal to one department, or leave it blank to make it
          available to everyone. Goals approved during goal-setting are also pooled in below,
          pending review, so nothing good gets lost quarter to quarter.
        </p>
      </div>

      {pending.length > 0 && (
        <div className="card">
          <div className="flex items-center justify-between mb-1">
            <p className="font-semibold text-base">Pending review</p>
            <span className="text-xs text-slate-500">{pending.length} waiting</span>
          </div>
          <p className="text-xs text-slate-500 mb-3">
            Pooled automatically from approved employee goals. Publish the ones worth reusing —
            only published goals show up in the picker.
          </p>
          <div className="space-y-2">
            {pending.map((item) => (
              <LibraryReviewRow key={item.id} item={item} />
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-700 border-b border-slate-200">
              <th className="py-2 font-semibold">Goal</th>
              <th className="py-2 font-semibold">Department</th>
              <th className="py-2 font-semibold">Suggested weight</th>
              <th className="py-2 font-semibold"></th>
            </tr>
          </thead>
          <tbody>
            {published.map((item) => (
              <GoalRow key={item.id} item={item} canManage={canManage} />
            ))}
            {published.length === 0 && (
              <tr>
                <td colSpan={4} className="py-4 text-slate-500">
                  No published library goals yet — add one below.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card space-y-4">
        <div>
          <p className="font-medium mb-3">Add a goal</p>
          <GoalForm departments={departments} />
        </div>
        <div className="pt-4" style={{ borderTop: "1px solid #f1f5f9" }}>
          <p className="font-medium mb-2">Bulk upload</p>
          <LibraryImportForm />
        </div>
      </div>
    </div>
  );
}
