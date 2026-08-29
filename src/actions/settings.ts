"use server";

import { db } from "@/db";
import { settings, competencyDefinitions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/guard";
import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";

export type ActionState = { error?: string; success?: string };

export async function updateSmtpSettingsAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireSession(["FOUNDER", "HR_ADMIN"]);
  const entries: Record<string, string> = {
    smtp_host: String(formData.get("smtp_host") || ""),
    smtp_port: String(formData.get("smtp_port") || "587"),
    smtp_secure: formData.get("smtp_secure") ? "true" : "false",
    smtp_user: String(formData.get("smtp_user") || ""),
    smtp_from_name: String(formData.get("smtp_from_name") || ""),
    smtp_from_email: String(formData.get("smtp_from_email") || ""),
  };
  const pass = String(formData.get("smtp_pass") || "");
  if (pass) entries.smtp_pass = pass; // only overwrite if provided (avoid clearing on blank re-save)

  for (const [key, value] of Object.entries(entries)) {
    const existing = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
    if (existing[0]) {
      await db.update(settings).set({ value }).where(eq(settings.key, key));
    } else {
      await db.insert(settings).values({ key, value });
    }
  }
  await audit(session.id, "SMTP_SETTINGS_UPDATED", "settings");
  revalidatePath("/admin/settings");
  return { success: "SMTP settings saved." };
}

export async function addCompetencyAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireSession(["FOUNDER", "HR_ADMIN"]);
  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim();
  if (!name) return { error: "Name is required." };
  await db.insert(competencyDefinitions).values({ name, description, sortOrder: Date.now() % 100000 });
  await audit(session.id, "COMPETENCY_ADDED", "competency_definition", undefined, { name });
  revalidatePath("/admin/settings");
  return { success: "Competency added." };
}

export async function toggleCompetencyAction(id: number) {
  const session = await requireSession(["FOUNDER", "HR_ADMIN"]);
  const rows = await db.select().from(competencyDefinitions).where(eq(competencyDefinitions.id, id)).limit(1);
  const comp = rows[0];
  if (!comp) return;
  await db.update(competencyDefinitions).set({ active: !comp.active }).where(eq(competencyDefinitions.id, id));
  await audit(session.id, "COMPETENCY_TOGGLED", "competency_definition", id);
  revalidatePath("/admin/settings");
}
