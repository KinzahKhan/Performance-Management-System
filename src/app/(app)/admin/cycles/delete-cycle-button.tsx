"use client";

import { useState, useTransition } from "react";
import { deleteCycleAction } from "@/actions/cycles";

export default function DeleteCycleButton({ cycleId, cycleName }: { cycleId: number; cycleName: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <span>
      <button
        className="text-sm text-red-600 underline underline-offset-2 disabled:opacity-50"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(`Delete ${cycleName}? This can't be undone.`)) return;
          setError(null);
          startTransition(async () => {
            const res = await deleteCycleAction(cycleId);
            if (res.error) setError(res.error);
          });
        }}
      >
        {pending ? "Deleting…" : "Delete"}
      </button>
      {error && <p className="text-xs text-red-600 mt-1 max-w-[220px] text-right">{error}</p>}
    </span>
  );
}
