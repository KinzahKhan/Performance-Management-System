"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { advanceCycleStatusAction } from "@/actions/cycles";

const NEXT_LABEL: Record<string, string> = {
  DRAFT: "Open Goal Setting",
  GOAL_SETTING: "Open Self-Appraisal",
  SELF_APPRAISAL: "Open Manager Assessment",
  MANAGER_ASSESSMENT: "Open HOD Assessment",
  HOD_ASSESSMENT: "Mark Completed",
  COMPLETED: "Close Cycle",
};

export default function AdvanceButton({ cycleId, status }: { cycleId: number; status: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const label = NEXT_LABEL[status];
  if (!label) return null;

  return (
    <div className="text-right">
      <button
        className="btn-primary"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await advanceCycleStatusAction(cycleId);
            setMsg(res.success || res.error || null);
            router.refresh();
          })
        }
      >
        {pending ? "Updating…" : label}
      </button>
      {msg && <p className="text-xs text-slate-500 mt-1">{msg}</p>}
    </div>
  );
}
