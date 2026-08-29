"use client";

import { useTransition } from "react";
import { deleteLibraryGoalAction } from "@/actions/goal-library";

type Item = {
  id: number;
  title: string;
  description: string | null;
  department: string | null;
  suggestedWeight: number | null;
};

export default function GoalRow({ item, canManage }: { item: Item; canManage: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <tr className="border-b border-slate-50 last:border-0">
      <td className="py-2.5 font-medium">
        {item.title}
        {item.description && <p className="text-xs text-slate-500 font-normal mt-0.5">{item.description}</p>}
      </td>
      <td className="py-2.5">{item.department ?? <span className="text-slate-400">All departments</span>}</td>
      <td className="py-2.5">{item.suggestedWeight ?? <span className="text-slate-400">—</span>}</td>
      <td className="py-2.5 text-right">
        {canManage && (
          <button
            className="text-xs text-red-600 underline"
            disabled={pending}
            onClick={() => startTransition(() => deleteLibraryGoalAction(item.id))}
          >
            Remove
          </button>
        )}
      </td>
    </tr>
  );
}
