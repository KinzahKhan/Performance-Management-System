"use server";

import Papa from "papaparse";
import { db } from "@/db";
import { employees, ROLES, type Role } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requirePermission, hasPermission } from "@/lib/permissions";
import { hashPassword } from "@/lib/password";
import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";

export type ActionState = { error?: string; success?: string };

const DEFAULT_PASSWORD = "Welcome123!";

type RosterRow = {
  employeeCode: string;
  name: string;
  email: string;
  title: string;
  department: string;
  role: string;
  managerEmail?: string;
  hodEmail?: string;
  joinDate?: string;
};

export async function importRosterAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requirePermission("manage_roster");
  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) return { error: "Choose a CSV file to import." };

  const text = await file.text();
  const parsed = Papa.parse<RosterRow>(text, { header: true, skipEmptyLines: true });
  if (parsed.errors.length > 0) {
    return { error: `CSV parse error: ${parsed.errors[0].message} (row ${parsed.errors[0].row})` };
  }

  const rows = parsed.data.filter((r) => r.email);
  if (rows.length === 0) return { error: "No valid rows found. Expected columns: employeeCode,name,email,title,department,role,managerEmail,hodEmail,joinDate" };

  const defaultHash = await hashPassword(DEFAULT_PASSWORD);
  let created = 0;
  let updated = 0;

  // Pass 1: upsert employees without manager/hod links.
  for (const r of rows) {
    const email = r.email.trim().toLowerCase();
    const role: Role = ROLES.includes(r.role?.trim() as Role) ? (r.role.trim() as Role) : "EMPLOYEE";
    const existing = await db.select().from(employees).where(eq(employees.email, email)).limit(1);

    if (existing[0]) {
      await db
        .update(employees)
        .set({
          employeeCode: r.employeeCode || existing[0].employeeCode,
          name: r.name || existing[0].name,
          title: r.title || existing[0].title,
          department: r.department || existing[0].department,
          role,
          joinDate: r.joinDate || existing[0].joinDate,
        })
        .where(eq(employees.id, existing[0].id));
      updated++;
    } else {
      await db.insert(employees).values({
        employeeCode: r.employeeCode || `EMP-${Date.now()}-${created}`,
        name: r.name,
        email,
        passwordHash: defaultHash,
        title: r.title || "",
        department: r.department || "",
        role,
        joinDate: r.joinDate || new Date().toISOString().slice(0, 10),
        mustResetPassword: true,
      });
      created++;
    }
  }

  // Pass 2: resolve manager/HOD relationships by email now that everyone exists.
  const all = await db.select().from(employees);
  const byEmail = new Map(all.map((e) => [e.email.toLowerCase(), e]));
  for (const r of rows) {
    const emp = byEmail.get(r.email.trim().toLowerCase());
    if (!emp) continue;
    const manager = r.managerEmail ? byEmail.get(r.managerEmail.trim().toLowerCase()) : undefined;
    const hod = r.hodEmail ? byEmail.get(r.hodEmail.trim().toLowerCase()) : undefined;
    if (manager || hod) {
      await db
        .update(employees)
        .set({
          managerId: manager?.id ?? emp.managerId,
          hodId: hod?.id ?? emp.hodId,
        })
        .where(eq(employees.id, emp.id));
    }
  }

  await audit(session.id, "ROSTER_IMPORTED", "employee", undefined, { created, updated, total: rows.length });
  revalidatePath("/admin/roster");
  return {
    success: `Imported ${rows.length} row(s): ${created} created, ${updated} updated. New employees default password: ${DEFAULT_PASSWORD} (must reset on first login).`,
  };
}

export async function toggleEmployeeActiveAction(id: number) {
  const session = await requirePermission("manage_roster");
  const rows = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
  const emp = rows[0];
  if (!emp) return;
  await db.update(employees).set({ active: !emp.active }).where(eq(employees.id, id));
  await audit(session.id, emp.active ? "EMPLOYEE_DEACTIVATED" : "EMPLOYEE_REACTIVATED", "employee", id);
  revalidatePath("/admin/roster");
}

export async function updateRoleAction(id: number, role: Role) {
  const session = await requirePermission("manage_roles");
  await db.update(employees).set({ role }).where(eq(employees.id, id));
  await audit(session.id, "ROLE_CHANGED", "employee", id, { role });
  revalidatePath("/admin/roster");
}

export async function updateEmployeeAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requirePermission("manage_roster");
  const id = Number(formData.get("id"));
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const title = String(formData.get("title") || "").trim();
  const department = String(formData.get("department") || "").trim();
  const roleRaw = String(formData.get("role") || "");
  const managerIdRaw = String(formData.get("managerId") || "");
  const hodIdRaw = String(formData.get("hodId") || "");

  if (!name || !email || !title || !department) {
    return { error: "Name, email, title, and department are required." };
  }

  const rows = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
  const emp = rows[0];
  if (!emp) return { error: "Employee not found." };

  if (email !== emp.email) {
    const dupe = await db.select().from(employees).where(eq(employees.email, email)).limit(1);
    if (dupe[0] && dupe[0].id !== id) return { error: "Another employee already uses that email." };
  }

  // Only actually apply the role field if this session is separately
  // permitted to change roles — matches updateRoleAction's guard.
  const canManageRoles = await hasPermission(session.role, "manage_roles");
  const role: Role =
    canManageRoles && (ROLES as readonly string[]).includes(roleRaw) ? (roleRaw as Role) : emp.role;

  const managerId = managerIdRaw ? Number(managerIdRaw) : null;
  const hodId = hodIdRaw ? Number(hodIdRaw) : null;
  if (managerId === id) return { error: "An employee can't be their own manager." };
  if (hodId === id) return { error: "An employee can't be their own HOD." };

  await db
    .update(employees)
    .set({ name, email, title, department, role, managerId, hodId })
    .where(eq(employees.id, id));

  await audit(session.id, "EMPLOYEE_UPDATED", "employee", id, { name, email, title, department, role });
  revalidatePath("/admin/roster");
  return { success: "Employee updated." };
}
