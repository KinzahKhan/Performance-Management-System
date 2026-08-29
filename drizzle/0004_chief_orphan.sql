ALTER TABLE `review_cycles` ADD `min_kpi_weight` integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE `review_cycles` ADD `max_kpi_weight` integer DEFAULT 20 NOT NULL;