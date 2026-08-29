"use client";

import { useActionState } from "react";
import { founderFinalizeAction, submitPncCommentAction, type ActionState } from "@/actions/final-review";

const initialState: ActionState = {};

export default function FinalizeForm({
  reviewId,
  defaultIncrement,
  defaultBonus,
  usedLmRecommendation,
  lmPromotionRecommended,
  lmPromotionTitle,
  lmComment,
  finalized,
  canFinalize,
  finalIncrementPct,
  finalBonusPct,
  finalPromotionDecision,
  pncComment,
  pncCommentByName,
  pncCommentAt,
}: {
  reviewId: number;
  defaultIncrement: number | null;
  defaultBonus: number | null;
  usedLmRecommendation: boolean;
  lmPromotionRecommended: boolean | null;
  lmPromotionTitle: string | null;
  lmComment: string | null;
  finalized: boolean;
  canFinalize: boolean;
  finalIncrementPct: number | null;
  finalBonusPct: number | null;
  finalPromotionDecision: string | null;
  pncComment: string | null;
  pncCommentByName: string | null;
  pncCommentAt: string | null;
}) {
  const [state, formAction, pending] = useActionState(founderFinalizeAction, initialState);
  const [pncState, pncFormAction, pncPending] = useActionState(submitPncCommentAction, initialState);

  // Fields are only actually locked to the founder's saved final numbers once the
  // review is FINALIZED. Before that, a read-only viewer (e.g. PnC) still sees the
  // live pre-fill (LM recommendation / system suggestion), just disabled.
  const locked = finalized || !canFinalize;

  return (
    <div className="space-y-3">
      <div className="card bg-slate-50">
        {!finalized && canFinalize && (
          <p className="text-xs text-slate-500 mb-3">
            Pre-filled from {usedLmRecommendation ? "the line manager's recommendation" : "the system suggestion (no LM recommendation yet)"} —
            edit any field below to override; your saved values are always final.
          </p>
        )}
        {!finalized && !canFinalize && (
          <p className="text-xs text-slate-500 mb-3">
            View only — pre-filled from{" "}
            {usedLmRecommendation ? "the line manager's recommendation" : "the system suggestion"}. Only the
            founder can finalize increment, bonus, and promotion decisions.
          </p>
        )}
        {lmComment && (
          <p className="text-xs text-slate-500 mb-3">
            <strong>LM comment:</strong> {lmComment}
          </p>
        )}
        {lmPromotionRecommended && (
          <p className="text-xs text-purple-700 mb-3">
            Line manager recommends promotion{lmPromotionTitle ? ` to "${lmPromotionTitle}"` : ""}.
          </p>
        )}
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="reviewId" value={reviewId} />
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Final increment %</label>
              <input
                name="finalIncrementPct"
                type="number"
                step="0.1"
                defaultValue={finalized ? finalIncrementPct ?? undefined : defaultIncrement ?? undefined}
                disabled={locked}
                required
                className="input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Final bonus %</label>
              <input
                name="finalBonusPct"
                type="number"
                step="0.1"
                defaultValue={finalized ? finalBonusPct ?? undefined : defaultBonus ?? undefined}
                disabled={locked}
                className="input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Promotion decision</label>
              <select
                name="promotionDecision"
                disabled={locked}
                defaultValue={
                  finalized
                    ? finalPromotionDecision ?? "NOT_RECOMMENDED"
                    : lmPromotionRecommended
                    ? "PENDING"
                    : "NOT_RECOMMENDED"
                }
                className="input"
              >
                <option value="NOT_RECOMMENDED">Not recommended</option>
                <option value="PENDING">Pending review</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="DEFERRED">Deferred</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Comments</label>
            <textarea name="comment" rows={2} disabled={locked} className="input" />
          </div>
          {state.error && <p className="text-sm text-red-600">{state.error}</p>}
          {state.success && <p className="text-sm text-green-600">{state.success}</p>}
          {!locked && (
            <button type="submit" disabled={pending} className="btn-primary">
              {pending ? "Finalizing…" : "Finalize decision"}
            </button>
          )}
        </form>
      </div>

      <div className="card bg-amber-50 border-amber-200">
        <p className="text-xs font-medium text-amber-900 mb-1">People &amp; Culture comment</p>
        <p className="text-xs text-amber-800 mb-2">
          PnC can add context here for the founder — this does not set or change the increment,
          bonus, or promotion decision.
        </p>
        {pncComment && (
          <p className="text-xs text-slate-600 mb-2 bg-white rounded p-2 border border-amber-100">
            {pncComment}
            {pncCommentByName && (
              <span className="block text-[11px] text-slate-400 mt-1">
                — {pncCommentByName}
                {pncCommentAt ? `, ${new Date(pncCommentAt).toLocaleString()}` : ""}
              </span>
            )}
          </p>
        )}
        <form action={pncFormAction} className="space-y-2">
          <input type="hidden" name="reviewId" value={reviewId} />
          <textarea
            name="pncComment"
            rows={2}
            defaultValue={pncComment ?? ""}
            className="input"
            placeholder="Add a note for the founder…"
          />
          {pncState.error && <p className="text-sm text-red-600">{pncState.error}</p>}
          {pncState.success && <p className="text-sm text-green-600">{pncState.success}</p>}
          <button type="submit" disabled={pncPending} className="btn-primary">
            {pncPending ? "Saving…" : "Save comment"}
          </button>
        </form>
      </div>
    </div>
  );
}
