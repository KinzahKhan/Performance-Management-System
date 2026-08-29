/**
 * Shared column catalog for the cycle CSV report — used by both the report
 * builder UI (src/app/(app)/admin/reports/report-builder.tsx) and the export
 * route (src/app/api/reports/export/route.ts) so the two never drift apart.
 */
export type ReportColumnKey =
  | "cycle"
  | "employee"
  | "department"
  | "title"
  | "goal"
  | "weight"
  | "goalStatus"
  | "goalLifecycle"
  | "lmComment"
  | "startDate"
  | "targetDate"
  | "selfRating"
  | "selfComment"
  | "managerRating"
  | "managerComment"
  | "hodRating"
  | "hodComment"
  | "selfRemarks"
  | "managerRemarks"
  | "hodRemarks"
  | "kpiScore"
  | "competencyScore"
  | "finalScore"
  | "scoreStatus"
  | "published";

export const REPORT_COLUMNS: { key: ReportColumnKey; label: string }[] = [
  { key: "cycle", label: "Cycle" },
  { key: "employee", label: "Employee" },
  { key: "department", label: "Department" },
  { key: "title", label: "Title" },
  { key: "goal", label: "Goal" },
  { key: "weight", label: "Weight" },
  { key: "goalStatus", label: "Goal Status" },
  { key: "goalLifecycle", label: "Goal Lifecycle" },
  { key: "lmComment", label: "LM Decision Note" },
  { key: "startDate", label: "Start Date" },
  { key: "targetDate", label: "Target Date" },
  { key: "selfRating", label: "Self Rating %" },
  { key: "selfComment", label: "Self Comment" },
  { key: "managerRating", label: "Manager Rating %" },
  { key: "managerComment", label: "Manager Comment" },
  { key: "hodRating", label: "HOD Rating %" },
  { key: "hodComment", label: "HOD Comment" },
  { key: "selfRemarks", label: "Self-Appraisal Overall Remarks" },
  { key: "managerRemarks", label: "Manager Overall Remarks" },
  { key: "hodRemarks", label: "HOD Overall Remarks" },
  { key: "kpiScore", label: "KPI Score (/80)" },
  { key: "competencyScore", label: "Competency Score (/20)" },
  { key: "finalScore", label: "Final Score (/100)" },
  { key: "scoreStatus", label: "Score Status" },
  { key: "published", label: "Published" },
];

export const DEFAULT_REPORT_COLUMNS: ReportColumnKey[] = REPORT_COLUMNS.map((c) => c.key);

export const REPORT_COLUMN_KEYS: ReportColumnKey[] = REPORT_COLUMNS.map((c) => c.key);
