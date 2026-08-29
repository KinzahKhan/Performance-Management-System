ALTER TABLE `kpis` ADD `decided_at` text;--> statement-breakpoint
ALTER TABLE `kpis` ADD `decided_by` integer;--> statement-breakpoint
ALTER TABLE `quarterly_scores` ADD `published` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `quarterly_scores` ADD `published_at` text;