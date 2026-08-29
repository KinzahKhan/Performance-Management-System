"use server";

import { db } from "@/db";
import { bonusBands } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/guard";
import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";

export type ActionState = { error?: string; success?: string };

export async function createBonusBandAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  // Only the founder (master user) may configure bonus bands.
  const session = await requireSession(["FOUNDER"]);
  const label = String(formData.get("label") || "").trim();
  const minScore = Number(formData.get("minScore"));
  const maxScore = Number(formData.get("maxScore"));
  const bonusPct = Number(formData.get("bonusPct"));
  const effectiveYear = Number(formData.get("effectiveYear"));

  if (!label) return { error: "Label is required." };
  if (minScore >= maxScore) return { error: "Min score must be less than max score." };
  if (bonusPct < 0) return { error: "Bonus % cannot be negative." };

  await db.insert(bonusBands).values({ label, minScore, maxScore, bonusPct, effectiveYear, sortOrder: minScore });
  await audit(session.id, "BONUS_BAND_CREATED", "bonus_band", undefined, {
    label,
    minScore,
    maxScore,
    bonusPct,
    effectiveYear,
  });
  revalidatePath("/admin/bonus-bands");
  return { success: "Band added." };
}

export async function updateBonusBandAction(
  id: number,
  data: { label: string; minScore: number; maxScore: number; bonusPct: number; effectiveYear: number }
): Promise<ActionState> {
  const session = await requireSession(["FOUNDER"]);
  const label = data.label.trim();
  const { minScore, maxScore, bonusPct, effectiveYear } = data;

  if (!label) return { error: "Label is required." };
  if (!Number.isFinite(minScore) || !Number.isFinite(maxScore) || minScore >= maxScore) {
    return { error: "Min score must be less than max score." };
  }
  if (!Number.isFinite(bonusPct) || bonusPct < 0) return { error: "Bonus % cannot be negative." };
  if (!Number.isFinite(effectiveYear)) return { error: "Effective year is required." };

  await db
    .update(bonusBands)
    .set({ label, minScore, maxScore, bonusPct, effectiveYear, sortOrder: minScore })
    .where(eq(bonusBands.id, id));
  await audit(session.id, "BONUS_BAND_UPDATED", "bonus_band", id, {
    label,
    minScore,
    maxScore,
    bonusPct,
    effectiveYear,
  });
  revalidatePath("/admin/bonus-bands");
  return { success: "Band updated." };
}

export async function deleteBonusBandAction(id: number) {
  const session = await requireSession(["FOUNDER"]);
  await db.delete(bonusBands).where(eq(bonusBands.id, id));
  await audit(session.id, "BONUS_BAND_DELETED", "bonus_band", id);
  revalidatePath("/admin/bonus-bands");
}
