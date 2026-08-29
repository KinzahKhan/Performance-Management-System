"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { publishScoresAction } from "@/actions/cycles";

export default function PublishButton({ cycleId, count }: { cycleId: number; count: number }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();

  if (count === 0) {
    return <p className="text-sm text-slate-500">All finalized scores for this cycle are published.</p>;
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-600">
        <strong>{count}</strong> finalized score{count === 1 ? "" : "s"} not yet visible to employees.
      </p>
      <button
        className="btn-primary"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await publishScoresAction(cycleId);
            setMessage(res.error ?? res.success ?? null);
            router.refresh();
          })
        }
      >
        {pending ? "Publishing…" : `Publish ${count} score${count === 1 ? "" : "s"}`}
      </button>
      {message && <p className="text-sm text-slate-600">{message}</p>}
    </div>
  );
}
