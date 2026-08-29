// Stage windows carry an end date (e.g. cycle.goalSettingEnd) that is used both
// for reminder emails AND, per the founder's requirement, to actually close a
// stage once its deadline has passed — independent of whether an admin has
// manually advanced the cycle's status. A null end date means "no enforced
// deadline" (open indefinitely until manually advanced).
export function isPastDeadline(endDate: string | null | undefined): boolean {
  if (!endDate) return false;
  const today = new Date().toISOString().slice(0, 10);
  return today > endDate;
}

export function deadlineMessage(stageLabel: string, endDate: string): string {
  return `${stageLabel} closed on ${endDate} — the deadline has passed and new submissions are no longer accepted for this cycle. Contact your HR Admin or Founder if you need an exception.`;
}
