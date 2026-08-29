"use server";

import { db } from "@/db";
import { rolePermissions, type Role } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { requirePermission, CUSTOMIZABLE_ROLES, PERMISSIONS, type PermissionKey } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";

export async function setRolePermissionAction(role: Role, key: PermissionKey, enabled: boolean) {
  // Gate the gate at the same bar as changing a role — whoever can promote
  // someone can also decide what that promotion actually grants them.
  const session = await requirePermission("manage_roles");
  if (!CUSTOMIZABLE_ROLES.includes(role)) return;
  if (!PERMISSIONS.some((p) => p.key === key)) return;

  const existing = await db
    .select()
    .from(rolePermissions)
    .where(and(eq(rolePermissions.role, role), eq(rolePermissions.permissionKey, key)))
    .limit(1);
  if (existing[0]) {
    await db.update(rolePermissions).set({ enabled }).where(eq(rolePermissions.id, existing[0].id));
  } else {
    await db.insert(rolePermissions).values({ role, permissionKey: key, enabled });
  }

  await audit(session.id, enabled ? "PERMISSION_GRANTED" : "PERMISSION_REVOKED", "role_permission", undefined, {
    role,
    key,
  });
  revalidatePath("/admin/permissions");
}
