import { NextRequest, NextResponse } from "next/server";
import { runReminderSweep } from "@/lib/reminders";
import { flushQueuedNotifications } from "@/lib/notify";

/**
 * Hit by an external scheduler (Vercel Cron, GitHub Actions, a Claude
 * scheduled task, cPanel cron, etc.) on a daily/hourly cadence. Scans all
 * open cycles for T-3 / T-1 / overdue deadlines and sends the resulting
 * emails via the configured SMTP transport.
 *
 * Secure with CRON_SECRET: ?secret=... or an "Authorization: Bearer ..." header.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const provided =
      req.nextUrl.searchParams.get("secret") ||
      req.headers.get("authorization")?.replace("Bearer ", "");
    if (provided !== secret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const sweep = await runReminderSweep();
  const flush = await flushQueuedNotifications();

  return NextResponse.json({ ok: true, ...sweep, ...flush });
}
