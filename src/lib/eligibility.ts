import type { employees, reviewCycles } from "@/db/schema";

type Employee = typeof employees.$inferSelect;
type Cycle = typeof reviewCycles.$inferSelect;

/**
 * An employee is eligible for a cycle if they joined on or before that
 * cycle's eligibility cutoff date. If no cutoff is configured for the
 * cycle, everyone active is eligible (backward-compatible default).
 *
 * Example: Control Panel sets "2026 Q1" eligibility cutoff to 2026-08-15 —
 * anyone who joined after that date sits out goal-setting/appraisal/
 * reminders for that quarter, and isn't counted in completion stats.
 */
export function isEligibleForCycle(employee: Pick<Employee, "joinDate">, cycle: Pick<Cycle, "eligibilityJoinCutoff">): boolean {
  if (!cycle.eligibilityJoinCutoff) return true;
  return employee.joinDate <= cycle.eligibilityJoinCutoff;
}

export function filterEligible<E extends Pick<Employee, "joinDate">>(
  employeesList: E[],
  cycle: Pick<Cycle, "eligibilityJoinCutoff">
): E[] {
  return employeesList.filter((e) => isEligibleForCycle(e, cycle));
}
