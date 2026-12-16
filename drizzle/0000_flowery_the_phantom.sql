CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `accounts_user_idx` ON `accounts` (`user_id`);--> statement-breakpoint
CREATE TABLE `ai_usage` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`purpose` text NOT NULL,
	`model` text NOT NULL,
	`input_tokens` integer DEFAULT 0 NOT NULL,
	`output_tokens` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ai_usage_user_idx` ON `ai_usage` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `application_events` (
	`id` text PRIMARY KEY NOT NULL,
	`application_id` text NOT NULL,
	`kind` text DEFAULT 'status' NOT NULL,
	`status` text NOT NULL,
	`detail` text DEFAULT '' NOT NULL,
	`source` text NOT NULL,
	`confidence` real,
	`meta_json` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `application_events_app_idx` ON `application_events` (`application_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `applications` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`user_id` text NOT NULL,
	`job_id` text NOT NULL,
	`resume_id` text,
	`mode` text NOT NULL,
	`status` text NOT NULL,
	`cover_letter` text,
	`cover_letter_by` text,
	`answers_json` text DEFAULT '[]' NOT NULL,
	`reply_alias` text NOT NULL,
	`approved_at` integer,
	`approved_by` text,
	`sent_at` integer,
	`send_state` text DEFAULT 'menunggu' NOT NULL,
	`send_day` text,
	`send_round` integer DEFAULT 1 NOT NULL,
	`send_attempts` integer DEFAULT 0 NOT NULL,
	`send_error` text,
	`provider_message_id` text,
	`sent_to` text,
	`sent_subject` text,
	`sent_body` text,
	`sent_resume_name` text,
	`sent_resume_sha256` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`job_id`) REFERENCES `jobs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`resume_id`) REFERENCES `resumes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `applications_code_unique` ON `applications` (`code`);--> statement-breakpoint
CREATE UNIQUE INDEX `applications_reply_alias_unique` ON `applications` (`reply_alias`);--> statement-breakpoint
CREATE UNIQUE INDEX `applications_user_job_uq` ON `applications` (`user_id`,`job_id`);--> statement-breakpoint
CREATE INDEX `applications_user_status_idx` ON `applications` (`user_id`,`status`,`updated_at`);--> statement-breakpoint
CREATE INDEX `applications_send_day_idx` ON `applications` (`user_id`,`send_day`);--> statement-breakpoint
CREATE INDEX `applications_provider_idx` ON `applications` (`provider_message_id`);--> statement-breakpoint
CREATE TABLE `consents` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`type` text NOT NULL,
	`version` text NOT NULL,
	`granted_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`revoked_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `consents_user_idx` ON `consents` (`user_id`,`type`);--> statement-breakpoint
CREATE TABLE `error_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`scope` text NOT NULL,
	`message` text NOT NULL,
	`detail` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `error_logs_created_idx` ON `error_logs` (`created_at`);--> statement-breakpoint
CREATE TABLE `inbound_emails` (
	`id` text PRIMARY KEY NOT NULL,
	`provider_id` text NOT NULL,
	`application_id` text NOT NULL,
	`from_address` text NOT NULL,
	`subject` text DEFAULT '' NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`label` text,
	`confidence` real,
	`forwarded_at` integer,
	`resolved_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inbound_emails_provider_id_unique` ON `inbound_emails` (`provider_id`);--> statement-breakpoint
CREATE INDEX `inbound_emails_app_idx` ON `inbound_emails` (`application_id`);--> statement-breakpoint
CREATE TABLE `job_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`user_id` text,
	`reason` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`resolved_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`job_id`) REFERENCES `jobs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `job_reports_user_uq` ON `job_reports` (`job_id`,`user_id`);--> statement-breakpoint
CREATE TABLE `job_sources` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`permission_ref` text,
	`is_enabled` integer DEFAULT false NOT NULL,
	`config_json` text DEFAULT '{}' NOT NULL,
	`sync_interval_minutes` integer DEFAULT 360 NOT NULL,
	`last_sync_at` integer,
	`last_error` text,
	`last_count` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT "job_sources_permission_chk" CHECK("job_sources"."is_enabled" = 0 or length(trim(coalesce("job_sources"."permission_ref", ''))) > 0)
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`external_id` text NOT NULL,
	`owner_user_id` text,
	`title` text NOT NULL,
	`company` text NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`cities_json` text DEFAULT '[]' NOT NULL,
	`work_mode` text,
	`job_type` text,
	`salary_min` integer,
	`salary_max` integer,
	`min_experience` real,
	`min_education` text,
	`description` text DEFAULT '' NOT NULL,
	`is_snippet` integer DEFAULT false NOT NULL,
	`skills_json` text DEFAULT '[]' NOT NULL,
	`language` text DEFAULT 'id' NOT NULL,
	`url` text,
	`apply_method` text NOT NULL,
	`apply_target` text DEFAULT '' NOT NULL,
	`dedupe_hash` text NOT NULL,
	`moderation` text DEFAULT 'aktif' NOT NULL,
	`fraud_reasons_json` text DEFAULT '[]' NOT NULL,
	`posted_at` integer,
	`expires_at` integer NOT NULL,
	`closed_at` integer,
	`embedding` F32_BLOB(512),
	`embedding_model` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `job_sources`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `jobs_source_external_uq` ON `jobs` (`source_id`,`external_id`);--> statement-breakpoint
CREATE INDEX `jobs_active_idx` ON `jobs` (`moderation`,`expires_at`);--> statement-breakpoint
CREATE INDEX `jobs_dedupe_idx` ON `jobs` (`dedupe_hash`);--> statement-breakpoint
CREATE INDEX `jobs_owner_idx` ON `jobs` (`owner_user_id`);--> statement-breakpoint
CREATE TABLE `local_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`channel` text NOT NULL,
	`recipient` text NOT NULL,
	`subject` text DEFAULT '' NOT NULL,
	`body` text NOT NULL,
	`meta_json` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `local_outbox_created_idx` ON `local_outbox` (`channel`,`created_at`);--> statement-breakpoint
CREATE TABLE `matches` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`job_id` text NOT NULL,
	`score` integer NOT NULL,
	`reasons_json` text NOT NULL,
	`state` text DEFAULT 'baru' NOT NULL,
	`feedback_reason` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`job_id`) REFERENCES `jobs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `matches_user_job_uq` ON `matches` (`user_id`,`job_id`);--> statement-breakpoint
CREATE INDEX `matches_user_score_idx` ON `matches` (`user_id`,`state`,`score`);--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`event_id` text NOT NULL,
	`state` text DEFAULT 'menunggu' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`deliver_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`sent_at` integer,
	`last_error` text,
	`read_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`) REFERENCES `application_events`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_event_id_unique` ON `notifications` (`event_id`);--> statement-breakpoint
CREATE INDEX `notifications_state_idx` ON `notifications` (`state`,`deliver_at`);--> statement-breakpoint
CREATE INDEX `notifications_user_idx` ON `notifications` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `preferences` (
	`user_id` text PRIMARY KEY NOT NULL,
	`job_titles_json` text DEFAULT '[]' NOT NULL,
	`salary_min` integer DEFAULT 0 NOT NULL,
	`salary_max` integer DEFAULT 0 NOT NULL,
	`locations_json` text DEFAULT '[]' NOT NULL,
	`work_modes_json` text DEFAULT '[]' NOT NULL,
	`job_types_json` text DEFAULT '[]' NOT NULL,
	`min_experience` text DEFAULT '0' NOT NULL,
	`min_education` text DEFAULT 'sma' NOT NULL,
	`company_blacklist_json` text DEFAULT '[]' NOT NULL,
	`apply_mode` text DEFAULT 'tinjau' NOT NULL,
	`daily_limit` integer DEFAULT 10 NOT NULL,
	`score_threshold` integer DEFAULT 80 NOT NULL,
	`paused_at` integer,
	`quiet_hours` integer DEFAULT true NOT NULL,
	`daily_digest` integer DEFAULT false NOT NULL,
	`weights_json` text,
	`completed_at` integer,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "preferences_salary_chk" CHECK("preferences"."salary_min" <= "preferences"."salary_max"),
	CONSTRAINT "preferences_limit_chk" CHECK("preferences"."daily_limit" between 1 and 10),
	CONSTRAINT "preferences_threshold_chk" CHECK("preferences"."score_threshold" between 80 and 100)
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`full_name` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`city` text DEFAULT '' NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`skills_json` text DEFAULT '[]' NOT NULL,
	`experiences_json` text DEFAULT '[]' NOT NULL,
	`educations_json` text DEFAULT '[]' NOT NULL,
	`experience_years` real DEFAULT 0 NOT NULL,
	`education_level` text,
	`embedding` F32_BLOB(512),
	`embedding_model` text,
	`source_resume_id` text,
	`confirmed_at` integer,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_resume_id`) REFERENCES `resumes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `queue_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`payload_json` text DEFAULT '{}' NOT NULL,
	`dedupe_key` text,
	`state` text DEFAULT 'antre' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`max_attempts` integer DEFAULT 3 NOT NULL,
	`run_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`locked_at` integer,
	`last_error` text,
	`finished_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `queue_jobs_dedupe_key_unique` ON `queue_jobs` (`dedupe_key`);--> statement-breakpoint
CREATE INDEX `queue_jobs_due_idx` ON `queue_jobs` (`state`,`run_at`);--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`reset_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `resumes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`file_name` text NOT NULL,
	`storage_key` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`sha256` text,
	`parse_status` text DEFAULT 'menunggu_unggah' NOT NULL,
	`parse_error` text,
	`parsed_by` text,
	`extracted_json` text,
	`is_active` integer DEFAULT false NOT NULL,
	`archived_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `resumes_storage_key_unique` ON `resumes` (`storage_key`);--> statement-breakpoint
CREATE INDEX `resumes_user_idx` ON `resumes` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`token` text NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_unique` ON `sessions` (`token`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE TABLE `telegram_link_tokens` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `telegram_link_tokens_user_idx` ON `telegram_link_tokens` (`user_id`);--> statement-breakpoint
CREATE TABLE `telegram_links` (
	`user_id` text PRIMARY KEY NOT NULL,
	`chat_id` text NOT NULL,
	`username` text,
	`linked_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `telegram_links_chat_id_unique` ON `telegram_links` (`chat_id`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`timezone` text DEFAULT 'Asia/Jakarta' NOT NULL,
	`role` text DEFAULT 'pelamar' NOT NULL,
	`onboarded_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE TABLE `verifications` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `verifications_identifier_idx` ON `verifications` (`identifier`);