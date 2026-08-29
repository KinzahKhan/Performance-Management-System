"use client";

import { useActionState, useState } from "react";
import { submitLmRecommendationAction, type ActionState } from "@/actions/final-review";

const initialState: ActionState = {};

export default function LmRecommendationForm({
  reviewId,
  suggested,
  suggestedBonus,
  currentTitle,
}: {
  reviewId: number;
  suggested: number | null;
  suggestedBonus: number | null;
  currentTitle: string;
}) {
  const [state, formAction, pending] = useActionState(submitLmRecommendationAction, initialState);
  const [promote, setPromote] = useState(false);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="reviewId" value={reviewId} />
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Your recommended increment %</label>
          <input
            name="incrementPct"
            type="number"
            step="0.1"
            defaultValue={suggested ?? undefined}
            required
            className="input"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Your recommended bonus %</label>
          <input
            name="bonusPct"
            type="number"
            step="0.1"
            defaultValue={suggestedBonus ?? undefined}
            className="input"
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id={`promote-${reviewId}`}
          name="promotionRecommended"
          checked={promote}
          onChange={(e) => setPromote(e.target.checked)}
        />
        <label htmlFor={`promote-${reviewId}`} className="text-sm">
          Recommend for promotion
        </label>
      </div>
      {promote && (
        <div>
          <label className="block text-xs text-slate-500 mb-1">Recommended new title</label>
          <input name="promotionTitle" className="input" placeholder={`Currently: ${currentTitle}`} />
        </div>
      )}
      <div>
        <label className="block text-xs text-slate-500 mb-1">Comments</label>
        <textarea name="comment" rows={2} className="input" />
      </div>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600">{state.success}</p>}
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Submitting…" : "Submit recommendation"}
      </button>
    </form>
  );
}
