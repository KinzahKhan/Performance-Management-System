import { redirect } from "next/navigation";
import { getFreshSession, type SessionUser } from "./auth";
import { db } from "@/db";
import { rolePermissions } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import type { Role } from "@/db/schema";

export type PermissionKey =
  | "manage_roster"
  | "manage_roles"
  | "manage_goal_library"
  | "view_reports"
  | "view_employee_requests"
  | "bulk_upload_goals"
  | "override_goals"
  | "override_evaluations";

export type PermissionDef = {
  key: PermissionKey;
  label: string;
  description: string;
  // Which roles have this permission out of the box, before any override in
  // role_permissions. FOUNDER always has everything and is never listed here
  // or in the toggle UI — it's checked separately, ahead of any lookup.
  defaultRoles: Role[];
};

export const PERMISSIONS: PermissionDef[] = [
  {
    key: "manage_roster",
    label: "Manage roster",
    description: "Edit, import, and deactivate employees.",
    defaultRoles: ["HR_ADMIN"],
  },
  {
    key: "manage_roles",
    label: "Change roles",
    description: "Promote or change an employee's role.",
    defaultRoles: ["HR_ADMIN"],
  },
  {
    key: "manage_goal_library",
    label: "Manage goal library",
    description: "Add, bulk-upload, or delete library goals directly (separate from reviewing/publishing pooled goals).",
    defaultRoles: ["HR_ADMIN"],
  },
  {
    key: "view_reports",
    label: "View reports",
    description: "View and download the cycle CSV reports.",
    defaultRoles: ["HR_ADMIN"],
  },
  {
    key: "view_employee_requests",
    label: "View Employee Requests",
    description: "See the full oversight panel of every employee's pipeline status, goals, and ratings.",
    defaultRoles: ["HR_ADMIN"],
  },
  {
    key: "bulk_upload_goals",
    label: "Bulk upload goals",
    description: "Bulk-create and auto-submit goals for many employees via CSV, from Employee Requests.",
    defaultRoles: ["HR_ADMIN"],
  },
  {
    key: "override_goals",
    label: "Override goals",
    description: "Rewrite or delete any employee's goal, or revert a goal set, at any time.",
    defaultRoles: ["HR_ADMIN"],
  },
  {
    key: "override_evaluations",
    label: "Override evaluations",
    description:
      "Fill in or skip a stage on someone's behalf, revert a stage, or delete & reinitiate a goal set or evaluation.",
    defaultRoles: ["HR_ADMIN"],
  },
];

/** Roles that can appear as columns in the permissions matrix at all. */
export const CUSTOMIZABLE_ROLES: Role[] = ["LINE_MANAGER", "HOD", "HR_ADMIN"];

export async function hasPermission(role: Role, key: PermissionKey): Promise<boolean> {
  if (role === "FOUNDER") return true;
  if (!CUSTOMIZABLE_ROLES.includes(role)) return false;
  const def = PERMISSIONS.find((p) => p.key === key);
  if (!def) return false;

  const rows = await db
    .select()
    .from(rolePermissions)
    .where(and(eq(rolePermissions.role, role), eq(rolePermissions.permissionKey, key)))
    .limit(1);
  if (rows[0]) return rows[0].enabled;
  return def.defaultRoles.includes(role);
}

/** Use in server components — authenticates, then redirects if not permitted. */
export async function requirePermission(key: PermissionKey): Promise<SessionUser> {
  const session = await getFreshSession();
  if (!session) redirect("/login");
  const allowed = await hasPermission(session.role, key);
  if (!allowed) redirect("/dashboard?error=forbidden");
  return session;
}

/** Use inside server actions — returns the session if permitted, otherwise null. */
export async function checkPermission(key: PermissionKey): Promise<SessionUser | null> {
  const session = await getFreshSession();
  if (!session) return null;
  const allowed = await hasPermission(session.role, key);
  return allowed ? session : null;
}
