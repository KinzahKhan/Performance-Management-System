"use server";

import { db } from "@/db";
import { annualReviews, employees } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/guard";
import { audit } from "@/lib/audit";
import { queueNotification } from "@/lib/notify";
import { ensureAnnualReview } from "@/lib/annual-review";
import { revalidatePath } from "next/cache";

export type ActionState = { error?: string; success?: string };

export async function submitLmRecommendationAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireSession(["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"]);
  const reviewId = Number(formData.get("reviewId"));
  const incrementPct = Number(formData.get("incrementPct"));
  const bonusPct = Number(formData.get("bonusPct") || 0);
  const promotionRecommended = formData.get("promotionRecommended") === "on";
  const promotionTitle = String(formData.get("promotionTitle") || "").trim();
  const comment = String(formData.get("comment") || "").trim();

  const rows = await db.select().from(annualReviews).where(eq(annualReviews.id, reviewId)).limit(1);
  const review = rows[0];
  if (!review) return { error: "Review not found." };

  const emp = await db.select().from(employees).where(eq(employees.id, review.employeeId)).limit(1);
  if (!emp[0] || emp[0].managerId !== session.id) {
    return { error: "You are not the line manager for this employee." };
  }
  if (incrementPct < 0 || incrementPct > 100) return { error: "Increment % looks invalid." };
  if (bonusPct < 0) return { error: "Bonus % looks invalid." };

  await db
    .update(annualReviews)
    .set({
      lmIncrementRecommendationPct: incrementPct,
      lmBonusRecommendationPct: bonusPct,
      lmPromotionRecommended: promotionRecommended,
      lmPromotionTitle: promotionRecommended ? promotionTitle : null,
      lmComment: comment,
      lmSubmittedAt: new Date().toISOString(),
      status: "PENDING_FOUNDER",
    })
    .where(eq(annualReviews.id, reviewId));

  // Notify all founders (master users) that a final decision is needed.
  const founders = await db.select().from(employees).where(eq(employees.role, "FOUNDER"));
  for (const f of founders) {
    await queueNotification(f.id, "FINAL_REVIEW_READY_FOUNDER", {
      employeeName: emp[0].name,
      extra: {
        suggested: review.systemSuggestedIncrementPct ?? "—",
        lmRecommended: incrementPct,
        suggestedBonus: review.systemSuggestedBonusPct ?? "—",
        lmRecommendedBonus: bonusPct,
      },
    });
  }

  await audit(session.id, "LM_RECOMMENDATION_SUBMITTED", "annual_review", reviewId, {
    incrementPct,
    bonusPct,
    promotionRecommended,
    promotionTitle,
  });
  revalidatePath("/final-review");
  revalidatePath("/founder/summary");
  return { success: "Recommendation submitted to the founder for final decision." };
}

export async function founderFinalizeAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireSession(["FOUNDER"]);
  const reviewId = Number(formData.get("reviewId"));
  const finalIncrementPct = Number(formData.get("finalIncrementPct"));
  const finalBonusPct = Number(formData.get("finalBonusPct") || 0);
  const promotionDecision = String(formData.get("promotionDecision") || "NOT_RECOMMENDED");
  const comment = String(formData.get("comment") || "").trim();

  if (finalIncrementPct < 0 || finalIncrementPct > 100) return { error: "Increment % looks invalid." };
  if (finalBonusPct < 0) return { error: "Bonus % looks invalid." };

  const rows = await db.select().from(annualReviews).where(eq(annualReviews.id, reviewId)).limit(1);
  const review = rows[0];
  if (!review) return { error: "Review not found." };

  await db
    .update(annualReviews)
    .set({
      founderFinalIncrementPct: finalIncrementPct,
      founderFinalBonusPct: finalBonusPct,
      founderPromotionDecision: promotionDecision,
      founderComment: comment,
      finalizedBy: session.id,
      finalizedAt: new Date().toISOString(),
      status: "FINALIZED",
    })
    .where(eq(annualReviews.id, reviewId));

  const emp = await db.select().from(employees).where(eq(employees.id, review.employeeId)).limit(1);
  if (emp[0]) {
    await queueNotification(emp[0].id, "FINAL_DECISION_NOTICE", {
      employeeName: emp[0].name,
      extra: { year: review.year, finalIncrementPct, finalBonusPct, promotionDecision },
    });
  }

  await audit(session.id, "FOUNDER_FINALIZED_REVIEW", "annual_review", reviewId, {
    finalIncrementPct,
    finalBonusPct,
    promotionDecision,
  });
  revalidatePath("/final-review");
  revalidatePath("/founder/summary");
  return { success: "Final decision recorded and employee notified." };
}

/**
 * People & Culture (HR Admin) commentary on a Founder Summary row — read/comment
 * only. PnC cannot set or change the increment %, bonus %, or promotion decision;
 * those remain Founder-exclusive master-user fields.
 */
export async function submitPncCommentAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireSession(["HR_ADMIN", "FOUNDER"]);
  const reviewId = Number(formData.get("reviewId"));
  const comment = String(formData.get("pncComment") || "").trim();

  const rows = await db.select().from(annualReviews).where(eq(annualReviews.id, reviewId)).limit(1);
  if (!rows[0]) return { error: "Review not found." };

  await db
    .update(annualReviews)
    .set({ pncComment: comment, pncCommentBy: session.id, pncCommentAt: new Date().toISOString() })
    .where(eq(annualReviews.id, reviewId));

  await audit(session.id, "PNC_COMMENT_SUBMITTED", "annual_review", reviewId, { comment });
  revalidatePath("/founder/summary");
  return { success: "Comment saved." };
}

/** Manual re-scan: useful if quarters were finalized before this feature existed, or after a manual data fix. */
export async function scanAnnualReviewsAction(year: number): Promise<ActionState> {
  await requireSession(["HR_ADMIN", "FOUNDER"]);
  const all = await db.select().from(employees).where(eq(employees.active, true));
  let created = 0;
  for (const e of all) {
    const result = await ensureAnnualReview(e.id, year);
    if (result) created++;
  }
  revalidatePath("/final-review");
  revalidatePath("/founder/summary");
  return { success: `Scanned ${all.length} employees for ${year}: ${created} annual review(s) ready.` };
}
