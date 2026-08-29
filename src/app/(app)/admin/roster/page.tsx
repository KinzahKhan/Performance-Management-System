import { getAllEmployees } from "@/lib/queries";
import { requirePermission, hasPermission } from "@/lib/permissions";
import ImportForm from "./import-form";
import RosterTable from "./roster-table";

export default async function RosterPage() {
  const session = await requirePermission("manage_roster");
  const canManageRoles = await hasPermission(session.role, "manage_roles");
  const employees = await getAllEmployees();
  const managers = new Map(employees.map((e) => [e.id, e.name]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Employee Roster</h1>
        <p className="text-slate-500 text-sm mt-1">
          {employees.length} employees. Import the full roster via CSV, or manage individual
          records below.
        </p>
      </div>

      <div className="card">
        <p className="font-medium mb-2">Import roster (CSV)</p>
        <p className="text-xs text-slate-500 mb-3">
          Columns: <code>employeeCode,name,email,title,department,role,managerEmail,hodEmail,joinDate</code>.
          Role must be one of EMPLOYEE, LINE_MANAGER, HOD, HR_ADMIN, FOUNDER. Existing employees
          are matched and updated by email; new employees get the default password
          <code> Welcome123!</code> and must reset it on first login.
        </p>
        <ImportForm />
      </div>

      <div className="card">
        <RosterTable
          employees={employees.map((e) => ({
            id: e.id,
            employeeCode: e.employeeCode,
            name: e.name,
            email: e.email,
            title: e.title,
            department: e.department,
            role: e.role,
            managerId: e.managerId,
            hodId: e.hodId,
            managerName: e.managerId ? managers.get(e.managerId) ?? "—" : "—",
            hodName: e.hodId ? managers.get(e.hodId) ?? "—" : "—",
            active: e.active,
          }))}
          allEmployees={employees.map((e) => ({ id: e.id, name: e.name }))}
          canManageRoles={canManageRoles}
          canEdit
        />
      </div>
    </div>
  );
}
