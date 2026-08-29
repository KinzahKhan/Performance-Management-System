import { db } from "@/db";
import { notifications, employees } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getTransport } from "./email/transport";
import { templates, type TemplateKey, type EmailTemplateInput } from "./email/templates";

/** Queue a notification row (does not send immediately). */
export async function queueNotification(
  toEmployeeId: number,
  type: TemplateKey,
  input: EmailTemplateInput,
  relatedCycleId?: number
) {
  const tpl = templates[type](input);
  await db.insert(notifications).values({
    toEmployeeId,
    type,
    subject: tpl.subject,
    body: tpl.body,
    relatedCycleId: relatedCycleId ?? null,
    status: "QUEUED",
  });
}

/**
 * Sends all QUEUED notifications via the configured SMTP transport.
 * If no SMTP is configured yet, notifications stay queued (visible in the
 * control panel notification log) so nothing is silently lost.
 */
export async function flushQueuedNotifications(limit = 100) {
  const transportInfo = await getTransport();
  const queued = await db
    .select()
    .from(notifications)
    .where(eq(notifications.status, "QUEUED"))
    .limit(limit);

  if (!transportInfo) {
    return { sent: 0, failed: 0, skipped: queued.length, configured: false };
  }

  const { transport, config } = transportInfo;
  let sent = 0;
  let failed = 0;

  for (const n of queued) {
    const rows = await db
      .select()
      .from(employees)
      .where(eq(employees.id, n.toEmployeeId))
      .limit(1);
    const emp = rows[0];
    if (!emp) {
      await db
        .update(notifications)
        .set({ status: "FAILED", error: "Recipient not found" })
        .where(eq(notifications.id, n.id));
      failed++;
      continue;
    }
    try {
      await transport.sendMail({
        from: `"${config.fromName}" <${config.fromEmail}>`,
        to: emp.email,
        subject: n.subject,
        html: n.body,
      });
      await db
        .update(notifications)
        .set({ status: "SENT", sentAt: new Date().toISOString() })
        .where(eq(notifications.id, n.id));
      sent++;
    } catch (err) {
      await db
        .update(notifications)
        .set({
          status: "FAILED",
          error: err instanceof Error ? err.message : String(err),
        })
        .where(eq(notifications.id, n.id));
      failed++;
    }
  }

  return { sent, failed, skipped: 0, configured: true };
}
