"use client";

import { useActionState, useEffect, useTransition, useState } from "react";
import { toggleEmployeeActiveAction, updateEmployeeAction, type ActionState } from "@/actions/roster";
import { ROLES } from "@/db/schema";

type Row = {
  id: number;
  employeeCode: string;
  name: string;
  email: string;
  title: string;
  department: string;
  role: string;
  managerId: number | null;
  hodId: number | null;
  managerName: string;
  hodName: string;
  active: boolean;
};

type PersonOption = { id: number; name: string };

const initialState: ActionState = {};

export default function RosterTable({
  employees,
  allEmployees,
  canManageRoles,
  canEdit,
}: {
  employees: Row[];
  allEmployees: PersonOption[];
  canManageRoles: boolean;
  canEdit: boolean;
}) {
  const [filter, setFilter] = useState("");
  const [pending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<number | null>(null);

  const filtered = employees.filter((e) =>
    `${e.name} ${e.email} ${e.department} ${e.title}`.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div>
      <input
        className="input mb-3 max-w-xs"
        placeholder="Filter by name, department, title…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-700 border-b border-slate-200">
              <th className="py-2 font-semibold">Code</th>
              <th className="py-2 font-semibold">Name</th>
              <th className="py-2 font-semibold">Email</th>
              <th className="py-2 font-semibold">Title</th>
              <th className="py-2 font-semibold">Department</th>
              <th className="py-2 font-semibold">Role</th>
              <th className="py-2 font-semibold">Manager</th>
              <th className="py-2 font-semibold">HOD</th>
              <th className="py-2 font-semibold">Status</th>
              {(canManageRoles || canEdit) && <th className="py-2 font-semibold"></th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map((e) =>
              editingId === e.id ? (
                <EditRow
                  key={e.id}
                  employee={e}
                  allEmployees={allEmployees}
                  canManageRoles={canManageRoles}
                  onClose={() => setEditingId(null)}
                />
              ) : (
                <tr key={e.id} className="border-b border-slate-50 last:border-0">
                  <td className="py-2 text-xs text-slate-500">{e.employeeCode}</td>
                  <td className="py-2 font-medium">{e.name}</td>
                  <td className="py-2 text-slate-500">{e.email}</td>
                  <td className="py-2">{e.title}</td>
                  <td className="py-2">{e.department}</td>
                  <td className="py-2">
                    <span className="badge bg-slate-100 text-slate-700">{e.role.replace("_", " ")}</span>
                  </td>
                  <td className="py-2">{e.managerName}</td>
                  <td className="py-2">{e.hodName}</td>
                  <td className="py-2">
                    <span className={`badge ${e.active ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"}`}>
                      {e.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  {(canManageRoles || canEdit) && (
                    <td className="py-2 text-right whitespace-nowrap">
                      {canEdit && (
                        <button
                          className="text-xs underline text-blue-700 mr-3"
                          onClick={() => setEditingId(e.id)}
                        >
                          Edit
                        </button>
                      )}
                      {canManageRoles && (
                        <button
                          className="text-xs underline text-slate-600"
                          disabled={pending}
                          onClick={() => startTransition(() => toggleEmployeeActiveAction(e.id))}
                        >
                          {e.active ? "Deactivate" : "Reactivate"}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EditRow({
  employee,
  allEmployees,
  canManageRoles,
  onClose,
}: {
  employee: Row;
  allEmployees: PersonOption[];
  canManageRoles: boolean;
  onClose: () => void;
}) {
  const [state, formAction, pending] = useActionState(updateEmployeeAction, initialState);

  useEffect(() => {
    if (state.success) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.success]);

  const others = allEmployees.filter((p) => p.id !== employee.id);

  return (
    <tr className="border-b border-slate-50 last:border-0 bg-slate-50/60">
      <td colSpan={10} className="py-3">
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="id" value={employee.id} />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Name</label>
              <input name="name" defaultValue={employee.name} required className="input" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Email</label>
              <input name="email" type="email" defaultValue={employee.email} required className="input" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Title</label>
              <input name="title" defaultValue={employee.title} required className="input" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Department</label>
              <input name="department" defaultValue={employee.department} required className="input" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Role</label>
              {canManageRoles ? (
                <select name="role" defaultValue={employee.role} className="input">
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r.replace("_", " ")}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <input type="hidden" name="role" value={employee.role} />
                  <input className="input" value={employee.role.replace("_", " ")} disabled />
                </>
              )}
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Manager</label>
              <select name="managerId" defaultValue={employee.managerId ?? ""} className="input">
                <option value="">— None —</option>
                {others.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">HOD</label>
              <select name="hodId" defaultValue={employee.hodId ?? ""} className="input">
                <option value="">— None —</option>
                {others.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {state.error && <p className="text-sm text-red-600">{state.error}</p>}
          <div className="flex items-center gap-3">
            <button type="submit" disabled={pending} className="btn-primary">
              {pending ? "Saving…" : "Save"}
            </button>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      </td>
    </tr>
  );
}
