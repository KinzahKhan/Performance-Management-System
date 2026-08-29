import { requireSession } from "@/lib/guard";
import { db } from "@/db";
import { annualReviews, employees } from "@/db/schema";
import SummaryTabs from "./summary-tabs";

export default async function FounderSummaryPage() {
  const session = await requireSession(["FOUNDER", "HR_ADMIN"]);
  const isFounder = session.role === "FOUNDER";

  const reviews = await db.select().from(annualReviews);
  const allEmployees = await db.select().from(employees);
  const empMap = new Map(allEmployees.map((e) => [e.id, e]));

  const rows = reviews
    .map((r) => {
      const emp = empMap.get(r.employeeId);
      if (!emp) return null;
      const manager = emp.managerId ? empMap.get(emp.managerId) : undefined;
      const pncBy = r.pncCommentBy ? empMap.get(r.pncCommentBy) : undefined;
      return {
        id: r.id,
        employeeId: emp.id,
        employeeName: emp.name,
        title: emp.title,
        department: emp.department,
        managerName: manager?.name ?? "—",
        year: r.year,
        averageScore: r.averageScore,
        lmIncrementRecommendationPct: r.lmIncrementRecommendationPct,
        lmBonusRecommendationPct: r.lmBonusRecommendationPct,
        lmPromotionRecommended: r.lmPromotionRecommended,
        lmPromotionTitle: r.lmPromotionTitle,
        lmComment: r.lmComment,
        systemSuggestedIncrementPct: r.systemSuggestedIncrementPct,
        systemSuggestedBonusPct: r.systemSuggestedBonusPct,
        founderFinalIncrementPct: r.founderFinalIncrementPct,
        founderFinalBonusPct: r.founderFinalBonusPct,
        founderPromotionDecision: r.founderPromotionDecision,
        status: r.status,
        pncComment: r.pncComment,
        pncCommentByName: pncBy?.name ?? null,
        pncCommentAt: r.pncCommentAt,
        founderComment: r.founderComment,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => b.year - a.year || (b.averageScore ?? 0) - (a.averageScore ?? 0));

  const departments = Array.from(new Set(allEmployees.map((e) => e.department))).sort();

  return (
    <div className="space-y-6">
      <div
        className="text-white"
        style={{
          background: "linear-gradient(135deg, #0a0a0f 0%, #0a0a0f 60%, #0138f0 140%)",
          borderRadius: "1.25rem",
          padding: "1.75rem",
          boxShadow: "0 1px 2px rgba(10,10,15,.03), 0 12px 28px -18px rgba(10,10,15,.35)",
        }}
      >
        <h1 className="text-2xl font-semibold tracking-tight">Founder Summary — Final Review Decisions</h1>
        <p className="text-sm mt-1 max-w-3xl" style={{ color: "#c7c7d1" }}>
          One-page master view of every annual review, filterable by department, status, and
          score. Click <strong className="text-white">Decide</strong> on any row to open its
          decision panel.
        </p>
      </div>

      <div className="card bg-blue-50 border-blue-200 text-sm text-blue-900">
        <p className="font-medium mb-1">How the numbers get here — and how you override them</p>
        <p>
          Each employee&apos;s 4-quarter average score produces a <strong>system-suggested</strong>{" "}
          increment/bonus % from the configured bands. Their line manager then submits their own{" "}
          <strong>LM-recommended</strong> % (and, optionally, a promotion). Your decision panel
          pre-fills from the LM&apos;s recommendation (or the system suggestion if the LM hasn&apos;t
          submitted yet) — every field stays editable, and as Founder your final number always
          wins, regardless of what the system or the LM suggested.
        </p>
      </div>

      <SummaryTabs rows={rows} departments={departments} isFounder={isFounder} />
    </div>
  );
}
