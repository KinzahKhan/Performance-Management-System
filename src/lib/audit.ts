import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export async function audit(
  actorId: number | null,
  action: string,
  entityType: string,
  entityId?: number | null,
  details?: Record<string, unknown>
) {
  await db.insert(auditLogs).values({
    actorId,
    action,
    entityType,
    entityId: entityId ?? null,
    details: details ? JSON.stringify(details) : null,
  });
}
