CREATE TABLE `annual_reviews` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`year` integer NOT NULL,
	`employee_id` integer NOT NULL,
	`q1_score_id` integer,
	`q2_score_id` integer,
	`q3_score_id` integer,
	`q4_score_id` integer,
	`average_score` real,
	`lm_increment_recommendation_pct` real,
	`lm_promotion_recommended` integer DEFAULT false,
	`lm_promotion_title` text,
	`lm_comment` text,
	`lm_submitted_at` text,
	`system_suggested_increment_pct` real,
	`founder_final_increment_pct` real,
	`founder_promotion_decision` text DEFAULT 'NOT_RECOMMENDED',
	`founder_comment` text,
	`finalized_by` integer,
	`finalized_at` text,
	`status` text DEFAULT 'AWAITING_QUARTERS' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `annual_reviews_unique_idx` ON `annual_reviews` (`year`,`employee_id`);--> statement-breakpoint
CREATE TABLE `appraisal_stages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cycle_id` integer NOT NULL,
	`employee_id` integer NOT NULL,
	`stage` text NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`submitted_at` text,
	`submitted_by` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `appraisal_stage_unique_idx` ON `appraisal_stages` (`cycle_id`,`employee_id`,`stage`);--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`actor_id` integer,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` integer,
	`details` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `competency_definitions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`active` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `competency_ratings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cycle_id` integer NOT NULL,
	`employee_id` integer NOT NULL,
	`competency_id` integer NOT NULL,
	`manager_rating` real,
	`manager_comment` text,
	`hod_rating` real,
	`hod_comment` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `competency_ratings_unique_idx` ON `competency_ratings` (`cycle_id`,`employee_id`,`competency_id`);--> statement-breakpoint
CREATE TABLE `employees` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`employee_code` text NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`title` text NOT NULL,
	`department` text NOT NULL,
	`role` text DEFAULT 'EMPLOYEE' NOT NULL,
	`manager_id` integer,
	`hod_id` integer,
	`join_date` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`must_reset_password` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `employees_email_idx` ON `employees` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `employees_code_idx` ON `employees` (`employee_code`);--> statement-breakpoint
CREATE TABLE `increment_bands` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`label` text NOT NULL,
	`min_score` real NOT NULL,
	`max_score` real NOT NULL,
	`increment_pct` real NOT NULL,
	`effective_year` integer NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `kpi_scores` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kpi_id` integer NOT NULL,
	`self_rating` real,
	`self_comment` text,
	`manager_rating` real,
	`manager_comment` text,
	`hod_rating` real,
	`hod_comment` text,
	`final_rating` real
);
--> statement-breakpoint
CREATE UNIQUE INDEX `kpi_scores_kpi_idx` ON `kpi_scores` (`kpi_id`);--> statement-breakpoint
CREATE TABLE `kpis` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cycle_id` integer NOT NULL,
	`employee_id` integer NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`category` text,
	`weight` integer NOT NULL,
	`target_description` text,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`lm_comment` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`to_employee_id` integer NOT NULL,
	`type` text NOT NULL,
	`subject` text NOT NULL,
	`body` text NOT NULL,
	`related_cycle_id` integer,
	`status` text DEFAULT 'QUEUED' NOT NULL,
	`error` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`sent_at` text
);
--> statement-breakpoint
CREATE TABLE `quarterly_scores` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cycle_id` integer NOT NULL,
	`employee_id` integer NOT NULL,
	`kpi_score` real,
	`competency_score` real,
	`final_score` real,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`finalized_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quarterly_scores_unique_idx` ON `quarterly_scores` (`cycle_id`,`employee_id`);--> statement-breakpoint
CREATE TABLE `review_cycles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`year` integer NOT NULL,
	`quarter` integer NOT NULL,
	`name` text NOT NULL,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`goal_setting_start` text,
	`goal_setting_end` text,
	`self_appraisal_start` text,
	`self_appraisal_end` text,
	`manager_assessment_start` text,
	`manager_assessment_end` text,
	`hod_assessment_start` text,
	`hod_assessment_end` text,
	`kpi_weight_pool` integer DEFAULT 80 NOT NULL,
	`competency_weight_pool` integer DEFAULT 20 NOT NULL,
	`created_by` integer,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cycle_year_quarter_idx` ON `review_cycles` (`year`,`quarter`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
