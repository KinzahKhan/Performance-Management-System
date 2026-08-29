import { getAllCycles } from "@/lib/queries";
import { requireSession } from "@/lib/guard";
import Link from "next/link";
import CreateCycleForm from "./create-cycle-form";
import RemindersButton from "./reminders-button";
import DeleteCycleButton from "./delete-cycle-button";

const STATUS_COLOR: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  GOAL_SETTING: "bg-blue-100 text-blue-800",
  SELF_APPRAISAL: "bg-indigo-100 text-indigo-800",
  MANAGER_ASSESSMENT: "bg-purple-100 text-purple-800",
  HOD_ASSESSMENT: "bg-fuchsia-100 text-fuchsia-800",
  COMPLETED: "bg-green-100 text-green-800",
  CLOSED: "bg-slate-200 text-slate-700",
};

export default async function CyclesAdminPage() {
  const session = await requireSession(["HR_ADMIN", "FOUNDER"]);
  const cycles = await getAllCycles();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Control Panel — Review Cycles</h1>
          <p className="text-slate-500 text-sm mt-1">
            Create quarterly cycles, set stage timelines, and monitor completion.
          </p>
        </div>
        <RemindersButton />
      </div>

      <div className="card">
        <p className="font-medium mb-3">Create a new cycle</p>
        <CreateCycleForm />
      </div>

      <div className="card">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-700 border-b border-slate-200">
              <th className="py-2 font-semibold">Cycle</th>
              <th className="py-2 font-semibold">Status</th>
              <th className="py-2 font-semibold"></th>
            </tr>
          </thead>
          <tbody>
            {cycles.map((c) => (
              <tr key={c.id} className="border-b border-slate-50 last:border-0">
                <td className="py-2.5 font-medium">{c.name}</td>
                <td className="py-2.5">
                  <span className={`badge ${STATUS_COLOR[c.status]}`}>{c.status.replace("_", " ")}</span>
                </td>
                <td className="py-2.5 text-right">
                  <div className="flex items-center justify-end gap-4">
                    <Link href={`/admin/cycles/${c.id}`} className="text-sm underline underline-offset-2">
                      Manage →
                    </Link>
                    {session.role === "FOUNDER" && <DeleteCycleButton cycleId={c.id} cycleName={c.name} />}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
