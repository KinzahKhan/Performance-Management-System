import { requireSession } from "@/lib/guard";
import Link from "next/link";
import { hasPermission } from "@/lib/permissions";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession(["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"]);
  const isAdmin = session.role === "HR_ADMIN" || session.role === "FOUNDER";

  // Areas below still hardcoded to isAdmin (Cycles, comp bands, Settings,
  // Notification Log, Permissions) aren't part of the customizable set yet —
  // everything else follows the role's actual granted permissions, so a
  // Line Manager or HOD only ever sees the tabs they've been given.
  const [canRoster, canGoalLibrary, canReports, canRequests] = isAdmin
    ? [true, true, true, true]
    : await Promise.all([
        hasPermission(session.role, "manage_roster"),
        hasPermission(session.role, "manage_goal_library"),
        hasPermission(session.role, "view_reports"),
        hasPermission(session.role, "view_employee_requests"),
      ]);

  return (
    <div className="space-y-6">
      <nav className="flex gap-4 text-sm border-b border-slate-200 pb-3 flex-wrap">
        {isAdmin && (
          <Link href="/admin/cycles" className="text-slate-600 hover:text-slate-900">
            Cycles
          </Link>
        )}
        {canRequests && (
          <Link href="/admin/requests" className="text-slate-600 hover:text-slate-900">
            Employee Requests
          </Link>
        )}
        {isAdmin && (
          <Link href="/admin/increment-bands" className="text-slate-600 hover:text-slate-900">
            Increment Bands
          </Link>
        )}
        {isAdmin && (
          <Link href="/admin/bonus-bands" className="text-slate-600 hover:text-slate-900">
            Bonus Bands
          </Link>
        )}
        {canGoalLibrary && (
          <Link href="/admin/goal-library" className="text-slate-600 hover:text-slate-900">
            Goal Library
          </Link>
        )}
        {canRoster && (
          <Link href="/admin/roster" className="text-slate-600 hover:text-slate-900">
            Employee Roster
          </Link>
        )}
        {isAdmin && (
          <Link href="/admin/settings" className="text-slate-600 hover:text-slate-900">
            Settings
          </Link>
        )}
        {isAdmin && (
          <Link href="/admin/notifications" className="text-slate-600 hover:text-slate-900">
            Notification Log
          </Link>
        )}
        {canReports && (
          <Link href="/admin/reports" className="text-slate-600 hover:text-slate-900">
            Reports
          </Link>
        )}
        {isAdmin && (
          <Link href="/admin/permissions" className="text-slate-600 hover:text-slate-900">
            Permissions
          </Link>
        )}
      </nav>
      {children}
    </div>
  );
}
