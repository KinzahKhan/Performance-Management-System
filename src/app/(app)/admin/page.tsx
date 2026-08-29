import { redirect } from "next/navigation";
import { requireSession } from "@/lib/guard";
import { hasPermission, type PermissionKey } from "@/lib/permissions";

/**
 * Lands anyone who opens Control Panel on whichever admin page they actually
 * have access to — HR Admin/Founder always go to Cycles, a Line Manager or
 * HOD granted some subset of admin permissions goes to the first one they
 * have, and anyone with nothing configured gets bounced to the dashboard.
 */
export default async function AdminIndexPage() {
  const session = await requireSession(["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"]);
  if (session.role === "HR_ADMIN" || session.role === "FOUNDER") redirect("/admin/cycles");

  const checks: { key: PermissionKey; href: string }[] = [
    { key: "view_employee_requests", href: "/admin/requests" },
    { key: "manage_goal_library", href: "/admin/goal-library" },
    { key: "manage_roster", href: "/admin/roster" },
    { key: "view_reports", href: "/admin/reports" },
  ];
  for (const c of checks) {
    if (await hasPermission(session.role, c.key)) redirect(c.href);
  }
  redirect("/dashboard?error=forbidden");
}
