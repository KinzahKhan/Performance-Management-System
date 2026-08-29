import {
  sqliteTable,
  text,
  integer,
  real,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

// ---------------------------------------------------------------------------
// Enums (stored as text, constrained in application code + CHECK-like usage)
// ---------------------------------------------------------------------------
export const ROLES = [
  "EMPLOYEE",
  "LINE_MANAGER",
  "HOD",
  "HR_ADMIN",
  "FOUNDER",
] as const;
export type Role = (typeof ROLES)[number];

export const CYCLE_STATUSES = [
  "DRAFT",
  "GOAL_SETTING",
  "SELF_APPRAISAL",
  "MANAGER_ASSESSMENT",
  "HOD_ASSESSMENT",
  "COMPLETED",
  "CLOSED",
] as const;
export type CycleStatus = (typeof CYCLE_STATUSES)[number];

export const KPI_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
  "REVERTED",
] as const;

export const STAGE_TYPES = ["SELF", "MANAGER", "HOD"] as const;
export type StageType = (typeof STAGE_TYPES)[number];

export const STAGE_STATUSES = ["PENDING", "IN_PROGRESS", "SUBMITTED"] as const;

export const ANNUAL_REVIEW_STATUSES = [
  "AWAITING_QUARTERS",
  "PENDING_LM",
  "PENDING_FOUNDER",
  "FINALIZED",
] as const;

export const PROMOTION_DECISIONS = [
  "NOT_RECOMMENDED",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "DEFERRED",
] as const;

// ---------------------------------------------------------------------------
// Employees (org structure + auth)
// ---------------------------------------------------------------------------
export const employees = sqliteTable(
  "employees",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    employeeCode: text("employee_code").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    title: text("title").notNull(),
    department: text("department").notNull(),
    role: text("role").$type<Role>().notNull().default("EMPLOYEE"),
    managerId: integer("manager_id"),
    hodId: integer("hod_id"),
    // Either a data: URL for an uploaded photo, or the token "bitmoji:male" /
    // "bitmoji:female" for one of the built-in generic avatars. Null = show
    // initials.
    avatarUrl: text("avatar_url"),
    joinDate: text("join_date").notNull(),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    mustResetPassword: integer("must_reset_password", { mode: "boolean" })
      .notNull()
      .default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => [
    uniqueIndex("employees_email_idx").on(t.email),
    uniqueIndex("employees_code_idx").on(t.employeeCode),
  ]
);

// ---------------------------------------------------------------------------
// Review cycles (quarterly) + control-panel-managed date windows
// ---------------------------------------------------------------------------
export const reviewCycles = sqliteTable(
  "review_cycles",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    year: integer("year").notNull(),
    quarter: integer("quarter").notNull(), // 1-4
    name: text("name").notNull(), // e.g. "2026 Q3"
    status: text("status").$type<CycleStatus>().notNull().default("DRAFT"),

    goalSettingStart: text("goal_setting_start"),
    goalSettingEnd: text("goal_setting_end"),
    selfAppraisalStart: text("self_appraisal_start"),
    selfAppraisalEnd: text("self_appraisal_end"),
    managerAssessmentStart: text("manager_assessment_start"),
    managerAssessmentEnd: text("manager_assessment_end"),
    hodAssessmentStart: text("hod_assessment_start"),
    hodAssessmentEnd: text("hod_assessment_end"),

    kpiWeightPool: integer("kpi_weight_pool").notNull().default(80),
    competencyWeightPool: integer("competency_weight_pool")
      .notNull()
      .default(20),
    // Per-cycle bounds on an individual KPI's weight — configurable from the
    // control panel (Cycle detail -> Scoring rules) instead of a fixed 2-20.
    minKpiWeight: integer("min_kpi_weight").notNull().default(2),
    maxKpiWeight: integer("max_kpi_weight").notNull().default(20),

    // Employees who joined AFTER this date are not eligible/participating in
    // this cycle (excluded from goal-setting prompts, reminders, and the
    // control panel's completion denominator). Leave null for "everyone
    // active is eligible" (the default, backward-compatible behavior).
    eligibilityJoinCutoff: text("eligibility_join_cutoff"),

    createdBy: integer("created_by"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => [uniqueIndex("cycle_year_quarter_idx").on(t.year, t.quarter)]
);

// ---------------------------------------------------------------------------
// Goals / KPIs — employee-defined, weight 2-20, pool sums to 80
// ---------------------------------------------------------------------------
export const kpis = sqliteTable("kpis", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  cycleId: integer("cycle_id").notNull(),
  employeeId: integer("employee_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category"),
  weight: integer("weight").notNull(), // 2-20
  targetDescription: text("target_description"),
  status: text("status").notNull().default("DRAFT"),
  // Remark from the goal-approval decision (approve/reject/revert) — mandatory
  // whenever the LM/HOD acts on a submitted goal set.
  lmComment: text("lm_comment"),
  decidedAt: text("decided_at"),
  decidedBy: integer("decided_by"),
  // ONGOING (default) goals need a fresh achievement rating every quarter
  // they're active. COMPLETED goals are locked — they stop appearing for
  // re-rating in later appraisal forms, but the rating already on them keeps
  // counting in that quarter's weighted KPI score like any other goal.
  lifecycleStatus: text("lifecycle_status").notNull().default("ONGOING"),
  completedAt: text("completed_at"),
  // Optional target window for the goal, shown as a simple timeline.
  startDate: text("start_date"),
  targetDate: text("target_date"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// Achievement ratings per KPI, filled progressively through the cascade
export const kpiScores = sqliteTable(
  "kpi_scores",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kpiId: integer("kpi_id").notNull(),
    selfRating: real("self_rating"), // 0-100 achievement %
    selfComment: text("self_comment"),
    managerRating: real("manager_rating"),
    managerComment: text("manager_comment"),
    hodRating: real("hod_rating"),
    hodComment: text("hod_comment"),
    finalRating: real("final_rating"), // resolved achievement % used in scoring
  },
  (t) => [uniqueIndex("kpi_scores_kpi_idx").on(t.kpiId)]
);

// ---------------------------------------------------------------------------
// Competencies (the fixed 20% behavioral component)
// ---------------------------------------------------------------------------
export const competencyDefinitions = sqliteTable("competency_definitions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const competencyRatings = sqliteTable(
  "competency_ratings",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    cycleId: integer("cycle_id").notNull(),
    employeeId: integer("employee_id").notNull(),
    competencyId: integer("competency_id").notNull(),
    managerRating: real("manager_rating"), // 0-5 scale
    managerComment: text("manager_comment"),
    hodRating: real("hod_rating"),
    hodComment: text("hod_comment"),
  },
  (t) => [
    uniqueIndex("competency_ratings_unique_idx").on(
      t.cycleId,
      t.employeeId,
      t.competencyId
    ),
  ]
);

// ---------------------------------------------------------------------------
// Appraisal stage tracking (drives workflow + reminders)
// ---------------------------------------------------------------------------
export const appraisalStages = sqliteTable(
  "appraisal_stages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    cycleId: integer("cycle_id").notNull(),
    employeeId: integer("employee_id").notNull(),
    stage: text("stage").$type<StageType>().notNull(),
    status: text("status").notNull().default("PENDING"),
    submittedAt: text("submitted_at"),
    submittedBy: integer("submitted_by"),
    // A single overall note for the whole submission at this stage (separate
    // from the per-goal comments), e.g. an employee's general self-appraisal
    // remarks or a manager's overall assessment note.
    overallComment: text("overall_comment"),
  },
  (t) => [
    uniqueIndex("appraisal_stage_unique_idx").on(
      t.cycleId,
      t.employeeId,
      t.stage
    ),
  ]
);

// ---------------------------------------------------------------------------
// Quarterly final scores (post HOD sign-off)
// ---------------------------------------------------------------------------
export const quarterlyScores = sqliteTable(
  "quarterly_scores",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    cycleId: integer("cycle_id").notNull(),
    employeeId: integer("employee_id").notNull(),
    kpiScore: real("kpi_score"), // out of 80
    competencyScore: real("competency_score"), // out of 20
    finalScore: real("final_score"), // out of 100
    status: text("status").notNull().default("PENDING"), // PENDING | FINALIZED
    finalizedAt: text("finalized_at"),
    // Scores are computed at HOD sign-off but stay hidden from the employee
    // (and out of their dashboard/history) until explicitly published by
    // HR Admin/Founder for the cycle.
    published: integer("published", { mode: "boolean" }).notNull().default(false),
    publishedAt: text("published_at"),
  },
  (t) => [
    uniqueIndex("quarterly_scores_unique_idx").on(t.cycleId, t.employeeId),
  ]
);

// ---------------------------------------------------------------------------
// Increment bands (founder-configurable, score range -> suggested %)
// ---------------------------------------------------------------------------
export const incrementBands = sqliteTable("increment_bands", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  label: text("label").notNull(), // e.g. "Outstanding"
  minScore: real("min_score").notNull(),
  maxScore: real("max_score").notNull(),
  incrementPct: real("increment_pct").notNull(),
  effectiveYear: integer("effective_year").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

// ---------------------------------------------------------------------------
// Bonus bands (founder-configurable, score range -> suggested bonus %)
// Same shape/mechanics as increment bands, kept as a separate table since a
// company may want a different set of thresholds/percentages for bonus vs.
// increment (e.g. a steeper curve rewarding top performers). Ranges are
// against the same 0-100 four-quarter average score used everywhere else.
// ---------------------------------------------------------------------------
export const bonusBands = sqliteTable("bonus_bands", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  label: text("label").notNull(), // e.g. "Outstanding"
  minScore: real("min_score").notNull(),
  maxScore: real("max_score").notNull(),
  bonusPct: real("bonus_pct").notNull(), // e.g. 200 = 200% of one month's salary
  effectiveYear: integer("effective_year").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

// ---------------------------------------------------------------------------
// Goal library — founder/HR-curated reusable KPI templates employees can
// browse and pull into their own goal-setting form instead of writing every
// KPI from scratch. Purely a convenience layer on top of the existing `kpis`
// table; picking a library goal just pre-fills the add-KPI form.
// ---------------------------------------------------------------------------
export const goalLibrary = sqliteTable("goal_library", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  description: text("description"),
  suggestedWeight: integer("suggested_weight"), // optional hint, 2-20
  department: text("department"), // null = available to every department
  createdBy: integer("created_by"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  // PENDING_REVIEW: auto-pooled from an LM/HOD-approved employee goal, not yet
  // pickable in the goal-setting form. PUBLISHED: pickable. REJECTED: hidden
  // but kept for the record. Goals added directly by HR/Founder (manual add or
  // bulk CSV import) skip the review step and start PUBLISHED.
  status: text("status").notNull().default("PUBLISHED"),
  sourceKpiId: integer("source_kpi_id"),
  sourceEmployeeName: text("source_employee_name"),
  reviewedBy: integer("reviewed_by"),
  reviewedAt: text("reviewed_at"),
});

// ---------------------------------------------------------------------------
// Annual (4-quarter) final review: increment + promotion decisioning
// ---------------------------------------------------------------------------
export const annualReviews = sqliteTable(
  "annual_reviews",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    year: integer("year").notNull(),
    employeeId: integer("employee_id").notNull(),

    q1ScoreId: integer("q1_score_id"),
    q2ScoreId: integer("q2_score_id"),
    q3ScoreId: integer("q3_score_id"),
    q4ScoreId: integer("q4_score_id"),
    averageScore: real("average_score"),

    lmIncrementRecommendationPct: real("lm_increment_recommendation_pct"),
    lmBonusRecommendationPct: real("lm_bonus_recommendation_pct"),
    lmPromotionRecommended: integer("lm_promotion_recommended", {
      mode: "boolean",
    }).default(false),
    lmPromotionTitle: text("lm_promotion_title"),
    lmComment: text("lm_comment"),
    lmSubmittedAt: text("lm_submitted_at"),

    systemSuggestedIncrementPct: real("system_suggested_increment_pct"),
    systemSuggestedBonusPct: real("system_suggested_bonus_pct"),

    founderFinalIncrementPct: real("founder_final_increment_pct"),
    founderFinalBonusPct: real("founder_final_bonus_pct"),
    founderPromotionDecision: text("founder_promotion_decision").default(
      "NOT_RECOMMENDED"
    ),
    founderComment: text("founder_comment"),
    finalizedBy: integer("finalized_by"),
    finalizedAt: text("finalized_at"),

    // People & Culture (HR Admin) commentary — visible alongside the LM's and
    // Founder's notes on the Founder Summary decision panel, but read/comment
    // only: PnC cannot set or override the increment/bonus/promotion fields,
    // that stays Founder-exclusive.
    pncComment: text("pnc_comment"),
    pncCommentBy: integer("pnc_comment_by"),
    pncCommentAt: text("pnc_comment_at"),

    status: text("status").notNull().default("AWAITING_QUARTERS"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => [uniqueIndex("annual_reviews_unique_idx").on(t.year, t.employeeId)]
);

// ---------------------------------------------------------------------------
// Settings (SMTP config, company name, reminder cadence) — key/value
// ---------------------------------------------------------------------------
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// ---------------------------------------------------------------------------
// Email / notification log
// ---------------------------------------------------------------------------
export const notifications = sqliteTable("notifications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  toEmployeeId: integer("to_employee_id").notNull(),
  type: text("type").notNull(), // e.g. CYCLE_OPEN, DEADLINE_T3, STAGE_READY, FINAL_REVIEW
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  relatedCycleId: integer("related_cycle_id"),
  status: text("status").notNull().default("QUEUED"), // QUEUED | SENT | FAILED
  error: text("error"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  sentAt: text("sent_at"),
});

// ---------------------------------------------------------------------------
// Audit log — traceability for score/increment overrides etc.
// ---------------------------------------------------------------------------
export const auditLogs = sqliteTable("audit_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  actorId: integer("actor_id"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  details: text("details"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// ---------------------------------------------------------------------------
// Role permissions — an explicit override per (role, permission key). No row
// = fall back to that permission's built-in default (see lib/permissions.ts).
// FOUNDER is never limited by this table — always full access, checked in
// code before any lookup here. EMPLOYEE is never eligible for any key in the
// catalog either, so it's excluded from the admin toggle UI entirely.
// ---------------------------------------------------------------------------
export const rolePermissions = sqliteTable(
  "role_permissions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    role: text("role").$type<Role>().notNull(),
    permissionKey: text("permission_key").notNull(),
    enabled: integer("enabled", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [uniqueIndex("role_permissions_unique_idx").on(t.role, t.permissionKey)]
);
