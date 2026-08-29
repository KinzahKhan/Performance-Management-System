import { db } from "@/db";
import { notifications, employees } from "@/db/schema";
import { desc } from "drizzle-orm";

export default async function NotificationsLogPage() {
  const rows = await db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(200);
  const allEmployees = await db.select().from(employees);
  const empMap = new Map(allEmployees.map((e) => [e.id, e]));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Notification Log</h1>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-700 border-b border-slate-200">
              <th className="py-2 font-semibold">Time</th>
              <th className="py-2 font-semibold">To</th>
              <th className="py-2 font-semibold">Type</th>
              <th className="py-2 font-semibold">Subject</th>
              <th className="py-2 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((n) => (
              <tr key={n.id} className="border-b border-slate-50 last:border-0">
                <td className="py-2 text-xs text-slate-500">{n.createdAt}</td>
                <td className="py-2">{empMap.get(n.toEmployeeId)?.name ?? n.toEmployeeId}</td>
                <td className="py-2 text-xs">{n.type}</td>
                <td className="py-2">{n.subject}</td>
                <td className="py-2">
                  <span
                    className={`badge ${
                      n.status === "SENT"
                        ? "bg-green-100 text-green-800"
                        : n.status === "FAILED"
                        ? "bg-red-100 text-red-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {n.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="text-sm text-slate-500">No notifications yet.</p>}
      </div>
    </div>
  );
}
