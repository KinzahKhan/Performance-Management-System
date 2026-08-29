CREATE TABLE `bonus_bands` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`label` text NOT NULL,
	`min_score` real NOT NULL,
	`max_score` real NOT NULL,
	`bonus_pct` real NOT NULL,
	`effective_year` integer NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE `annual_reviews` ADD `lm_bonus_recommendation_pct` real;--> statement-breakpoint
ALTER TABLE `annual_reviews` ADD `system_suggested_bonus_pct` real;--> statement-breakpoint
ALTER TABLE `annual_reviews` ADD `founder_final_bonus_pct` real;--> statement-breakpoint
ALTER TABLE `review_cycles` ADD `eligibility_join_cutoff` text;