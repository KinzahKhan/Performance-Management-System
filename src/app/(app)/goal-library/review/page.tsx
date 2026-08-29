import { db } from "@/db";
import { goalLibrary } from "@/db/schema";
import { and, eq, asc } from "drizzle-orm";
import { requireSession } from "@/lib/guard";
import { LibraryReviewRow } from "@/components/library-review-row";

export default async function GoalLibraryReviewPage() {
  const session = await requireSession(["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"]);
  const isAdmin = session.role === "HR_ADMIN" || session.role === "FOUNDER";

  const pending = isAdmin
    ? await db
        .select()
        .from(goalLibrary)
        .where(eq(goalLibrary.status, "PENDING_REVIEW"))
        .orderBy(asc(goalLibrary.title))
    : await db
        .select()
        .from(goalLibrary)
        .where(and(eq(goalLibrary.status, "PENDING_REVIEW"), eq(goalLibrary.department, session.department)))
        .orderBy(asc(goalLibrary.title));

  return (
    <div className="space-y-6 w-full" style={{ maxWidth: 768, margin: "0 auto" }}>
      <div>
        <h1 className="text-2xl font-semibold">Goal Library — Review</h1>
        <p className="text-slate-500 text-sm mt-1">
          Goals you (or another manager) approved during goal-setting are pooled here automatically
          for future reference. Publish the ones worth reusing next quarter — only published goals
          show up in the picker on the goal-setting form.
          {!isAdmin && " Scoped to your department."}
        </p>
      </div>

      <div className="card">
        {pending.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing waiting for review right now.</p>
        ) : (
          <div className="space-y-2">
            {pending.map((item) => (
              <LibraryReviewRow key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
