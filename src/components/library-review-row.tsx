"use client";

import { useTransition } from "react";
import { publishLibraryGoalAction, rejectLibraryGoalAction } from "@/actions/goal-library";

type PendingItem = {
  id: number;
  title: string;
  description: string | null;
  department: string | null;
  suggestedWeight: number | null;
  sourceEmployeeName: string | null;
};

export function LibraryReviewRow({ item }: { item: PendingItem }) {
  const [pending, startTransition] = useTransition();

  return (
    <div
      className="flex items-start justify-between gap-3 rounded-xl px-4 py-3"
      style={{ background: "#fffbeb", border: "1px solid #fde68a" }}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium">{item.title}</p>
        {item.description && <p className="text-xs text-slate-500 mt-0.5">{item.description}</p>}
        <p className="text-xs text-slate-400 mt-1">
          {item.department ?? "All departments"}
          {item.suggestedWeight != null && <> · weight {item.suggestedWeight}</>}
          {item.sourceEmployeeName && <> · approved from {item.sourceEmployeeName}&apos;s goals</>}
        </p>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <button
          className="text-xs font-medium text-green-700 underline"
          disabled={pending}
          onClick={() => startTransition(() => publishLibraryGoalAction(item.id))}
        >
          Publish
        </button>
        <button
          className="text-xs text-red-600 underline"
          disabled={pending}
          onClick={() => startTransition(() => rejectLibraryGoalAction(item.id))}
        >
          Reject
        </button>
      </div>
    </div>
  );
}
