"use server";

import Papa from "papaparse";
import { db } from "@/db";
import { goalLibrary } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/guard";
import { requirePermission } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";

export type ActionState = { error?: string; success?: string };

export async function createLibraryGoalAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requirePermission("manage_goal_library");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const department = String(formData.get("department") || "").trim();
  const weightRaw = String(formData.get("suggestedWeight") || "").trim();
  const suggestedWeight = weightRaw ? Number(weightRaw) : null;

  if (!title) return { error: "Title is required." };
  if (suggestedWeight !== null && (!Number.isFinite(suggestedWeight) || suggestedWeight < 2 || suggestedWeight > 20)) {
    return { error: "Suggested weight must be between 2 and 20 (or left blank)." };
  }

  // Added directly by HR/Founder — no review step needed, goes straight live.
  await db.insert(goalLibrary).values({
    title,
    description: description || null,
    department: department || null,
    suggestedWeight,
    createdBy: session.id,
    status: "PUBLISHED",
  });
  await audit(session.id, "GOAL_LIBRARY_ITEM_CREATED", "goal_library", undefined, { title, department });
  revalidatePath("/admin/goal-library");
  revalidatePath("/goals");
  return { success: "Goal added to the library." };
}

type LibraryImportRow = {
  title: string;
  description?: string;
  department?: string;
  suggestedWeight?: string;
};

/**
 * Bulk-add multiple library templates in one go instead of the one-at-a-time
 * "Add a goal" form. Expected columns: title,description,department,suggestedWeight
 * (description/department/suggestedWeight are all optional; blank department
 * means "available to every department"). Goes straight to PUBLISHED, same as
 * a manually-added entry — this is HR/Founder curating the library directly,
 * not the auto-pooled-from-approvals review queue.
 */
export async function bulkImportLibraryGoalsAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requirePermission("manage_goal_library");
  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) return { error: "Choose a CSV file to import." };

  const text = await file.text();
  const parsed = Papa.parse<LibraryImportRow>(text, { header: true, skipEmptyLines: true });
  if (parsed.errors.length > 0) {
    return { error: `CSV parse error: ${parsed.errors[0].message} (row ${parsed.errors[0].row})` };
  }

  const rows = parsed.data.filter((r) => r.title && r.title.trim());
  if (rows.length === 0) {
    return { error: "No valid rows found. Expected columns: title,description,department,suggestedWeight" };
  }

  let created = 0;
  for (const r of rows) {
    const weightRaw = (r.suggestedWeight || "").trim();
    const parsedWeight = weightRaw ? Number(weightRaw) : null;
    const suggestedWeight = parsedWeight !== null && Number.isFinite(parsedWeight) ? parsedWeight : null;

    await db.insert(goalLibrary).values({
      title: r.title.trim(),
      description: r.description?.trim() || null,
      department: r.department?.trim() || null,
      suggestedWeight,
      createdBy: session.id,
      status: "PUBLISHED",
    });
    created++;
  }

  await audit(session.id, "GOAL_LIBRARY_BULK_IMPORTED", "goal_library", undefined, { count: created });
  revalidatePath("/admin/goal-library");
  revalidatePath("/goals");
  return { success: `Imported ${created} goal${created === 1 ? "" : "s"} into the library.` };
}

export async function deleteLibraryGoalAction(id: number) {
  const session = await requirePermission("manage_goal_library");
  await db.delete(goalLibrary).where(eq(goalLibrary.id, id));
  await audit(session.id, "GOAL_LIBRARY_ITEM_DELETED", "goal_library", id);
  revalidatePath("/admin/goal-library");
  revalidatePath("/goals");
}

/**
 * Publish an auto-pooled (PENDING_REVIEW) library entry so it becomes pickable
 * on the goal-setting form. HR/Founder can publish anything; a line manager or
 * HOD can only publish entries from their own department.
 */
export async function publishLibraryGoalAction(id: number) {
  const session = await requireSession(["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"]);
  const isAdmin = session.role === "HR_ADMIN" || session.role === "FOUNDER";

  const rows = await db.select().from(goalLibrary).where(eq(goalLibrary.id, id)).limit(1);
  const item = rows[0];
  if (!item) return;
  if (!isAdmin && item.department !== session.department) return;

  await db
    .update(goalLibrary)
    .set({ status: "PUBLISHED", reviewedBy: session.id, reviewedAt: new Date().toISOString() })
    .where(eq(goalLibrary.id, id));
  await audit(session.id, "GOAL_LIBRARY_ITEM_PUBLISHED", "goal_library", id, { title: item.title });
  revalidatePath("/admin/goal-library");
  revalidatePath("/goal-library/review");
  revalidatePath("/goals");
}

/** Reject a pooled entry — kept on file (not deleted) but never shown as pickable. */
export async function rejectLibraryGoalAction(id: number) {
  const session = await requireSession(["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"]);
  const isAdmin = session.role === "HR_ADMIN" || session.role === "FOUNDER";

  const rows = await db.select().from(goalLibrary).where(eq(goalLibrary.id, id)).limit(1);
  const item = rows[0];
  if (!item) return;
  if (!isAdmin && item.department !== session.department) return;

  await db
    .update(goalLibrary)
    .set({ status: "REJECTED", reviewedBy: session.id, reviewedAt: new Date().toISOString() })
    .where(eq(goalLibrary.id, id));
  await audit(session.id, "GOAL_LIBRARY_ITEM_REJECTED", "goal_library", id, { title: item.title });
  revalidatePath("/admin/goal-library");
  revalidatePath("/goal-library/review");
}

/**
 * Called from decideKpisAction (goals.ts) whenever a goal set is approved —
 * pools each newly-approved goal into the library as PENDING_REVIEW for
 * future reference, deduped by title+department so the same recurring goal
 * doesn't pile up copies every quarter.
 */
export async function poolApprovedGoalsIntoLibrary(
  approverId: number,
  department: string,
  employeeName: string,
  goals: { id: number; title: string; description: string | null; weight: number }[]
) {
  if (goals.length === 0) return;
  const existing = await db.select().from(goalLibrary).where(eq(goalLibrary.department, department));
  const existingTitles = new Set(existing.map((e) => e.title.trim().toLowerCase()));

  for (const g of goals) {
    const key = g.title.trim().toLowerCase();
    if (!key || existingTitles.has(key)) continue;
    existingTitles.add(key);
    await db.insert(goalLibrary).values({
      title: g.title,
      description: g.description,
      department,
      suggestedWeight: g.weight,
      createdBy: approverId,
      status: "PENDING_REVIEW",
      sourceKpiId: g.id,
      sourceEmployeeName: employeeName,
    });
  }
}
