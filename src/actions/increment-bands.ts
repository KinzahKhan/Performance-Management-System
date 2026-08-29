"use server";

import { db } from "@/db";
import { incrementBands } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/guard";
import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";

export type ActionState = { error?: string; success?: string };

export async function createBandAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  // Only the founder (master user) may configure increment bands.
  const session = await requireSession(["FOUNDER"]);
  const label = String(formData.get("label") || "").trim();
  const minScore = Number(formData.get("minScore"));
  const maxScore = Number(formData.get("maxScore"));
  const incrementPct = Number(formData.get("incrementPct"));
  const effectiveYear = Number(formData.get("effectiveYear"));

  if (!label) return { error: "Label is required." };
  if (minScore >= maxScore) return { error: "Min score must be less than max score." };
  if (incrementPct < 0) return { error: "Increment % cannot be negative." };

  await db.insert(incrementBands).values({ label, minScore, maxScore, incrementPct, effectiveYear, sortOrder: minScore });
  await audit(session.id, "INCREMENT_BAND_CREATED", "increment_band", undefined, {
    label,
    minScore,
    maxScore,
    incrementPct,
    effectiveYear,
  });
  revalidatePath("/admin/increment-bands");
  return { success: "Band added." };
}

export async function updateBandAction(
  id: number,
  data: { label: string; minScore: number; maxScore: number; incrementPct: number; effectiveYear: number }
): Promise<ActionState> {
  const session = await requireSession(["FOUNDER"]);
  const label = data.label.trim();
  const { minScore, maxScore, incrementPct, effectiveYear } = data;

  if (!label) return { error: "Label is required." };
  if (!Number.isFinite(minScore) || !Number.isFinite(maxScore) || minScore >= maxScore) {
    return { error: "Min score must be less than max score." };
  }
  if (!Number.isFinite(incrementPct) || incrementPct < 0) return { error: "Increment % cannot be negative." };
  if (!Number.isFinite(effectiveYear)) return { error: "Effective year is required." };

  await db
    .update(incrementBands)
    .set({ label, minScore, maxScore, incrementPct, effectiveYear, sortOrder: minScore })
    .where(eq(incrementBands.id, id));
  await audit(session.id, "INCREMENT_BAND_UPDATED", "increment_band", id, {
    label,
    minScore,
    maxScore,
    incrementPct,
    effectiveYear,
  });
  revalidatePath("/admin/increment-bands");
  return { success: "Band updated." };
}

export async function deleteBandAction(id: number) {
  const session = await requireSession(["FOUNDER"]);
  await db.delete(incrementBands).where(eq(incrementBands.id, id));
  await audit(session.id, "INCREMENT_BAND_DELETED", "increment_band", id);
  revalidatePath("/admin/increment-bands");
}
