import { db } from "@/db";
import { bonusBands } from "@/db/schema";
import { asc } from "drizzle-orm";
import { requireSession } from "@/lib/guard";
import BandForm from "./band-form";
import BandRow from "./band-row";

export default async function BonusBandsPage() {
  const session = await requireSession(["HR_ADMIN", "FOUNDER"]);
  const bands = await db.select().from(bonusBands).orderBy(asc(bonusBands.minScore));
  const isFounder = session.role === "FOUNDER";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Bonus Bands</h1>
        <p className="text-slate-500 text-sm mt-1">
          Score ranges (out of 100, based on the 4-quarter average) map to a system-suggested
          bonus % — shown alongside the increment recommendation during Final Review. Only the
          Founder can create or change bands, and the final bonus % can always be overridden per
          employee during Final Review. These are placeholder ranges — adjust them to your actual
          policy whenever you're ready.
        </p>
      </div>

      <div className="card">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-700 border-b border-slate-200">
              <th className="py-2 font-semibold">Label</th>
              <th className="py-2 font-semibold">Score Range</th>
              <th className="py-2 font-semibold">Bonus %</th>
              <th className="py-2 font-semibold">Effective Year</th>
              <th className="py-2 font-semibold"></th>
            </tr>
          </thead>
          <tbody>
            {bands.map((b) => (
              <BandRow key={b.id} band={b} isFounder={isFounder} />
            ))}
            {bands.length === 0 && (
              <tr>
                <td colSpan={5} className="py-4 text-slate-500">
                  No bonus bands configured yet — add one below.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isFounder ? (
        <div className="card">
          <p className="font-medium mb-3">Add a band</p>
          <BandForm />
        </div>
      ) : (
        <p className="text-sm text-slate-500">Only the Founder can add or remove bands.</p>
      )}
    </div>
  );
}
