DROP INDEX `jobs_active_idx`;--> statement-breakpoint
CREATE INDEX `jobs_shortlist_idx` ON `jobs` (`expires_at`,`closed_at`,`moderation`,`work_mode`,`min_experience`,`min_education`,`owner_user_id`,`source_id`,`job_type`,`cities_json`,`embedding_model`);--> statement-breakpoint
ALTER TABLE `preferences` ADD `matched_at` integer;--> statement-breakpoint
CREATE INDEX `preferences_matched_idx` ON `preferences` (`matched_at`);