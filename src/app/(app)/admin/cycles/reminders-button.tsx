"use client";

import { useState, useTransition } from "react";
import { triggerReminderSweepAction } from "@/actions/cycles";

export default function RemindersButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="text-right">
      <button
        className="btn-secondary"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await triggerReminderSweepAction();
            setMsg(res.success || res.error || null);
          })
        }
      >
        {pending ? "Running…" : "Run reminder sweep now"}
      </button>
      {msg && <p className="text-xs text-slate-500 mt-1 max-w-xs">{msg}</p>}
    </div>
  );
}
