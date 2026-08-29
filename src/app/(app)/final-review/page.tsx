import { requireSession } from "@/lib/guard";
import { db } from "@/db";
import { annualReviews, employees } from "@/db/schema";
import LmRecommendationForm from "./lm-form";
import ScanButton from "./scan-button";

export default async function FinalReviewPage() {
  const session = await requireSession(["LINE_MANAGER", "HOD", "HR_ADMIN", "FOUNDER"]);

  const allReviews = await db.select().from(annualReviews);
  const allEmployees = await db.select().from(employees);
  const empMap = new Map(allEmployees.map((e) => [e.id, e]));

  const myPending = allReviews.filter((r) => {
    const emp = empMap.get(r.employeeId);
    return emp?.managerId === session.id && r.status === "PENDING_LM";
  });

  const mySubmitted = allReviews.filter((r) => {
    const emp = empMap.get(r.employeeId);
    return emp?.managerId === session.id && (r.status === "PENDING_FOUNDER" || r.status === "FINALIZED");
  });

  const currentYear = new Date().getFullYear();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Final Review — Increment & Promotion Recommendations</h1>
          <p className="text-slate-500 text-sm mt-1">
            Shown here once an employee you manage has completed all 4 quarterly reviews for the year.
          </p>
        </div>
        {(session.role === "HR_ADMIN" || session.role === "FOUNDER") && <ScanButton year={currentYear} />}
      </div>

      {myPending.length === 0 ? (
        <div className="card text-sm text-slate-500">
          No annual reviews are currently awaiting your recommendation.
        </div>
      ) : (
        <div className="space-y-4">
          {myPending.map((r) => {
            const emp = empMap.get(r.employeeId)!;
            return (
              <div key={r.id} className="card">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="font-medium">{emp.name}</p>
                    <p className="text-xs text-slate-500">
                      {emp.title} · {r.year} average score: <strong>{r.averageScore}/100</strong>
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="badge bg-slate-100 text-slate-700">
                      System suggests increment: {r.systemSuggestedIncrementPct ?? "—"}%
                    </span>
                    <span className="badge bg-slate-100 text-slate-700">
                      System suggests bonus: {r.systemSuggestedBonusPct ?? "—"}%
                    </span>
                  </div>
                </div>
                <LmRecommendationForm
                  reviewId={r.id}
                  suggested={r.systemSuggestedIncrementPct}
                  suggestedBonus={r.systemSuggestedBonusPct}
                  currentTitle={emp.title}
                />
              </div>
            );
          })}
        </div>
      )}

      {mySubmitted.length > 0 && (
        <div className="card">
          <p className="font-medium mb-3">Previously submitted</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-700 border-b border-slate-200">
                <th className="py-2 font-semibold">Employee</th>
                <th className="py-2 font-semibold">Year</th>
                <th className="py-2 font-semibold">Your increment rec.</th>
                <th className="py-2 font-semibold">Your bonus rec.</th>
                <th className="py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {mySubmitted.map((r) => {
                const emp = empMap.get(r.employeeId)!;
                return (
                  <tr key={r.id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2">{emp.name}</td>
                    <td className="py-2">{r.year}</td>
                    <td className="py-2">{r.lmIncrementRecommendationPct}%</td>
                    <td className="py-2">{r.lmBonusRecommendationPct ?? "—"}%</td>
                    <td className="py-2">
                      <span className="badge bg-slate-100 text-slate-600">{r.status.replace("_", " ")}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
