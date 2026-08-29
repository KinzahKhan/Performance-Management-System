import { requireSession } from "@/lib/guard";
import { db } from "@/db";
import { rolePermissions } from "@/db/schema";
import { PERMISSIONS, CUSTOMIZABLE_ROLES } from "@/lib/permissions";
import PermissionToggle from "./permission-toggle";

const ROLE_LABEL: Record<string, string> = {
  LINE_MANAGER: "Line Manager",
  HOD: "HOD",
  HR_ADMIN: "HR Admin",
};

export default async function PermissionsPage() {
  // Deliberately not itself customizable — only HR Admin/Founder ever manage
  // who can do what, so this control can't grant itself away.
  await requireSession(["HR_ADMIN", "FOUNDER"]);
  const overrides = await db.select().from(rolePermissions);
  const overrideMap = new Map(overrides.map((o) => [`${o.role}:${o.permissionKey}`, o.enabled]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Role Permissions</h1>
        <p className="text-slate-500 text-sm mt-1">
          Decide what each role can actually do. Founder always has full access regardless of these
          toggles. Employees are never eligible for anything on this page.
        </p>
      </div>

      <div className="card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-700 border-b border-slate-200">
                <th className="py-2 font-semibold">Permission</th>
                {CUSTOMIZABLE_ROLES.map((role) => (
                  <th key={role} className="py-2 font-semibold text-center">
                    {ROLE_LABEL[role]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((perm) => (
                <tr key={perm.key} className="border-b border-slate-50 last:border-0">
                  <td className="py-3 pr-4 align-top">
                    <p className="font-medium">{perm.label}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{perm.description}</p>
                  </td>
                  {CUSTOMIZABLE_ROLES.map((role) => {
                    const override = overrideMap.get(`${role}:${perm.key}`);
                    const enabled = override ?? perm.defaultRoles.includes(role);
                    return (
                      <td key={role} className="py-3 text-center">
                        <div className="flex justify-center">
                          <PermissionToggle role={role} permKey={perm.key} initialEnabled={enabled} />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
