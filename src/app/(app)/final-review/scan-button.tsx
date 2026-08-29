"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { scanAnnualReviewsAction } from "@/actions/final-review";

export default function ScanButton({ year }: { year: number }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <div className="text-right">
      <button
        className="btn-secondary"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await scanAnnualReviewsAction(year);
            setMsg(res.success || res.error || null);
            router.refresh();
          })
        }
      >
        {pending ? "Scanning…" : `Scan for ${year} annual reviews`}
      </button>
      {msg && <p className="text-xs text-slate-500 mt-1 max-w-xs">{msg}</p>}
    </div>
  );
}
