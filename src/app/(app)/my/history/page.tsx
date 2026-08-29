import { requireSession } from "@/lib/guard";
import { getMyQuarterlyHistory, getMyAnnualReviews } from "@/lib/queries";
import { scoreLabel } from "@/lib/scoring";

export default async function MyHistoryPage() {
  const session = await requireSession();
  const history = await getMyQuarterlyHistory(session.id);
  const annualReviews = await getMyAnnualReviews(session.id);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">My Performance History</h1>

      <div className="card">
        <p className="font-medium mb-3">Quarterly Scores</p>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">No quarterly scores yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-700 border-b border-slate-200">
                <th className="py-2 font-semibold">Cycle</th>
                <th className="py-2 font-semibold">KPI Score (/80)</th>
                <th className="py-2 font-semibold">Competency (/20)</th>
                <th className="py-2 font-semibold">Final Score</th>
                <th className="py-2 font-semibold">Rating</th>
                <th className="py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map(({ score, cycle }) => {
                const visible = score.status === "FINALIZED" && score.published;
                const awaitingPublish = score.status === "FINALIZED" && !score.published;
                return (
                  <tr key={score.id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5">{cycle!.name}</td>
                    <td className="py-2.5">{visible ? score.kpiScore ?? "—" : "—"}</td>
                    <td className="py-2.5">{visible ? score.competencyScore ?? "—" : "—"}</td>
                    <td className="py-2.5 font-medium">{visible ? score.finalScore ?? "—" : "—"}</td>
                    <td className="py-2.5">
                      {visible && score.finalScore != null ? scoreLabel(score.finalScore) : "—"}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`badge ${
                          visible
                            ? "bg-green-100 text-green-800"
                            : awaitingPublish
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {awaitingPublish ? "Awaiting publication" : score.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <p className="font-medium mb-3">Annual Reviews (Increment & Promotion)</p>
        {annualReviews.length === 0 ? (
          <p className="text-sm text-slate-500">No annual reviews yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-700 border-b border-slate-200">
                <th className="py-2 font-semibold">Year</th>
                <th className="py-2 font-semibold">Average Score</th>
                <th className="py-2 font-semibold">Increment</th>
                <th className="py-2 font-semibold">Bonus</th>
                <th className="py-2 font-semibold">Promotion</th>
                <th className="py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {annualReviews.map((r) => (
                <tr key={r.id} className="border-b border-slate-50 last:border-0">
                  <td className="py-2.5">{r.year}</td>
                  <td className="py-2.5">{r.averageScore ?? "—"}</td>
                  <td className="py-2.5">
                    {r.founderFinalIncrementPct != null ? `${r.founderFinalIncrementPct}%` : "Pending"}
                  </td>
                  <td className="py-2.5">
                    {r.founderFinalBonusPct != null ? `${r.founderFinalBonusPct}%` : "Pending"}
                  </td>
                  <td className="py-2.5">{r.founderPromotionDecision?.replace("_", " ") ?? "—"}</td>
                  <td className="py-2.5">
                    <span className="badge bg-slate-100 text-slate-600">{r.status.replace("_", " ")}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
