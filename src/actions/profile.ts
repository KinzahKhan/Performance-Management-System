"use server";

import { db } from "@/db";
import { employees } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/guard";
import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";

export type ActionState = { error?: string; success?: string };

const MAX_DATA_URL_LENGTH = 2_000_000; // ~1.5MB decoded — plenty for an avatar, keeps sqlite rows small
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export async function updateAvatarAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireSession();
  const mode = String(formData.get("mode") || "");

  let avatarUrl: string | null;

  if (mode === "clear") {
    avatarUrl = null;
  } else if (mode === "bitmoji") {
    const choice = String(formData.get("bitmoji") || "");
    if (choice !== "male" && choice !== "female") {
      return { error: "Pick a valid avatar." };
    }
    avatarUrl = `bitmoji:${choice}`;
  } else if (mode === "upload") {
    const dataUrl = String(formData.get("avatarDataUrl") || "");
    if (!dataUrl.startsWith("data:image/")) {
      return { error: "Choose an image file to upload." };
    }
    const mime = dataUrl.slice(5, dataUrl.indexOf(";"));
    if (!ALLOWED_TYPES.includes(mime)) {
      return { error: "Please upload a PNG, JPEG, WEBP, or GIF image." };
    }
    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      return { error: "That image is too large — please use one under ~1.5MB." };
    }
    avatarUrl = dataUrl;
  } else {
    return { error: "Nothing to save." };
  }

  await db.update(employees).set({ avatarUrl }).where(eq(employees.id, session.id));
  await audit(session.id, "AVATAR_UPDATED", "employee", session.id, { mode });

  revalidatePath("/account/profile");
  revalidatePath("/dashboard");
  revalidatePath("/admin/roster");
  revalidatePath("/appraisal/team");
  revalidatePath("/appraisal/hod");

  return { success: mode === "clear" ? "Photo removed." : "Saved." };
}
