import { db } from "@/db";
import { reviewCycles, quarterlyScores, annualReviews, incrementBands, bonusBands, employees } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { computeAnnualAverage, suggestIncrementPct, suggestBonusPct } from "./scoring";
import { queueNotification } from "./notify";

/**
 * Call after a Q4 HOD sign-off finalizes a quarterly score. If all 4 quarters
 * of the given year are finalized for this employee, creates/updates the
 * AnnualReview row (status PENDING_LM) and notifies their line manager to
 * submit an increment/promotion recommendation.
 */
export async function ensureAnnualReview(employeeId: number, year: number) {
  const cycles = await db
    .select()
    .from(reviewCycles)
    .where(and(eq(reviewCycles.year, year)));
  const byQuarter = new Map(cycles.map((c) => [c.quarter, c]));

  const scoreByQuarter = new Map<number, typeof quarterlyScores.$inferSelect>();
  for (let q = 1; q <= 4; q++) {
    const cycle = byQuarter.get(q);
    if (!cycle) return null;
    const rows = await db
      .select()
      .from(quarterlyScores)
      .where(and(eq(quarterlyScores.cycleId, cycle.id), eq(quarterlyScores.employeeId, employeeId)))
      .limit(1);
    if (!rows[0] || rows[0].status !== "FINALIZED") return null;
    scoreByQuarter.set(q, rows[0]);
  }

  const scores = [1, 2, 3, 4].map((q) => scoreByQuarter.get(q)!.finalScore);
  const average = computeAnnualAverage(scores);
  if (average == null) return null;

  const bands = await db.select().from(incrementBands).where(eq(incrementBands.effectiveYear, year));
  const suggestion = suggestIncrementPct(
    average,
    bands.map((b) => ({ minScore: b.minScore, maxScore: b.maxScore, incrementPct: b.incrementPct, label: b.label }))
  );

  const bBands = await db.select().from(bonusBands).where(eq(bonusBands.effectiveYear, year));
  const bonusSuggestion = suggestBonusPct(
    average,
    bBands.map((b) => ({ minScore: b.minScore, maxScore: b.maxScore, bonusPct: b.bonusPct, label: b.label }))
  );

  const existing = await db
    .select()
    .from(annualReviews)
    .where(and(eq(annualReviews.year, year), eq(annualReviews.employeeId, employeeId)))
    .limit(1);

  if (existing[0]) {
    if (existing[0].status !== "AWAITING_QUARTERS") return existing[0];
    await db
      .update(annualReviews)
      .set({
        q1ScoreId: scoreByQuarter.get(1)!.id,
        q2ScoreId: scoreByQuarter.get(2)!.id,
        q3ScoreId: scoreByQuarter.get(3)!.id,
        q4ScoreId: scoreByQuarter.get(4)!.id,
        averageScore: average,
        systemSuggestedIncrementPct: suggestion?.pct ?? null,
        systemSuggestedBonusPct: bonusSuggestion?.pct ?? null,
        status: "PENDING_LM",
      })
      .where(eq(annualReviews.id, existing[0].id));
  } else {
    await db.insert(annualReviews).values({
      year,
      employeeId,
      q1ScoreId: scoreByQuarter.get(1)!.id,
      q2ScoreId: scoreByQuarter.get(2)!.id,
      q3ScoreId: scoreByQuarter.get(3)!.id,
      q4ScoreId: scoreByQuarter.get(4)!.id,
      averageScore: average,
      systemSuggestedIncrementPct: suggestion?.pct ?? null,
      systemSuggestedBonusPct: bonusSuggestion?.pct ?? null,
      status: "PENDING_LM",
    });
  }

  const emp = await db.select().from(employees).where(eq(employees.id, employeeId)).limit(1);
  if (emp[0]?.managerId) {
    await queueNotification(emp[0].managerId, "FINAL_REVIEW_READY_LM", {
      employeeName: emp[0].name,
      extra: { year, averageScore: average },
    });
  }

  return true;
}
