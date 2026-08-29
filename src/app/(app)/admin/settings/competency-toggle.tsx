"use client";

import { useTransition } from "react";
import { toggleCompetencyAction } from "@/actions/settings";

export default function CompetencyToggle({ id }: { id: number }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      className="text-xs underline text-slate-600"
      disabled={pending}
      onClick={() => startTransition(() => toggleCompetencyAction(id))}
    >
      Toggle
    </button>
  );
}
