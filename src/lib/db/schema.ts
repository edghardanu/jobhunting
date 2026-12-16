import { sql } from "drizzle-orm";
import {
  blob,
  check,
  customType,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { ApplicationStatus, EventKind, EventSource } from "../constants/status";
import type { EducationId, ExperienceId, JobTypeId, WorkModeId } from "../constants/options";
import type { CvExtraction, EducationItem, ExperienceItem } from "../cv/types";
import type { MatchReasons, ScoreWeights } from "../matching/types";

export const EMBEDDING_DIMENSIONS = 512;

/** Kolom vektor libSQL/Turso (F32_BLOB), dibandingkan dengan vector_distance_cos. */
const vector = customType<{ data: number[]; driverData: ArrayBuffer | Uint8Array }>({
  dataType: () => `F32_BLOB(${EMBEDDING_DIMENSIONS})`,
  toDriver: (value) => sql`vector32(${JSON.stringify(value)})`,
  fromDriver: (value) => {
    const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
    const copy = bytes.slice();
    return Array.from(new Float32Array(copy.buffer, 0, Math.floor(copy.byteLength / 4)));
  },
});

const now = sql`(unixepoch() * 1000)`;
const timestamp = (name: string) => integer(name, { mode: "timestamp_ms" });
const createdAt = () => timestamp("created_at").notNull().default(now);
const bool = (name: string) => integer(name, { mode: "boolean" });

// --- Akun ---------------------------------------------------------------------

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: bool("email_verified").notNull().default(false),
  image: text("image"),
  timezone: text("timezone").notNull().default("Asia/Jakarta"),
  role: text("role", { enum: ["pelamar", "admin"] }).notNull().default("pelamar"),
  onboardedAt: timestamp("onboarded_at"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at").notNull().default(now),
});

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at").notNull().default(now),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const accounts = sqliteTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at").notNull().default(now),
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

export const verifications = sqliteTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at").notNull().default(now),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

export const consents = sqliteTable(
  "consents",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type", { enum: ["pemrosesan_data", "pemrosesan_ai", "lamar_otomatis"] }).notNull(),
    version: text("version").notNull(),
    grantedAt: timestamp("granted_at").notNull().default(now),
    revokedAt: timestamp("revoked_at"),
  },
  (t) => [index("consents_user_idx").on(t.userId, t.type)],
);

// --- Telegram -----------------------------------------------------------------

export const telegramLinks = sqliteTable("telegram_links", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  chatId: text("chat_id").notNull().unique(),
  username: text("username"),
  linkedAt: timestamp("linked_at").notNull().default(now),
  isActive: bool("is_active").notNull().default(true),
});

export const telegramLinkTokens = sqliteTable(
  "telegram_link_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
  },
  (t) => [index("telegram_link_tokens_user_idx").on(t.userId)],
);

// --- CV dan profil --------------------------------------------------------------

export const resumes = sqliteTable(
  "resumes",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text("sha256"),
    parseStatus: text("parse_status", {
      enum: ["menunggu_unggah", "membaca", "selesai", "gagal"],
    }).notNull().default("menunggu_unggah"),
    parseError: text("parse_error"),
    parsedBy: text("parsed_by", { enum: ["ai", "ai_ocr", "lokal"] }),
    extracted: text("extracted_json", { mode: "json" }).$type<CvExtraction>(),
    isActive: bool("is_active").notNull().default(false),
    archivedAt: timestamp("archived_at"),
    createdAt: createdAt(),
  },
  (t) => [index("resumes_user_idx").on(t.userId, t.createdAt)],
);

/** Isi CV yang terenkripsi, dipecah per potongan. Hanya dibaca lewat lib/storage/database.ts. */
export const fileParts = sqliteTable(
  "file_parts",
  {
    key: text("key").notNull(),
    part: integer("part").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    data: blob("data", { mode: "buffer" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.key, t.part] })],
);

export const profiles = sqliteTable("profiles", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  city: text("city").notNull().default(""),
  summary: text("summary").notNull().default(""),
  skills: text("skills_json", { mode: "json" }).$type<string[]>().notNull().default([]),
  experiences: text("experiences_json", { mode: "json" }).$type<ExperienceItem[]>().notNull().default([]),
  educations: text("educations_json", { mode: "json" }).$type<EducationItem[]>().notNull().default([]),
  experienceYears: real("experience_years").notNull().default(0),
  educationLevel: text("education_level").$type<EducationId>(),
  embedding: vector("embedding"),
  embeddingModel: text("embedding_model"),
  sourceResumeId: text("source_resume_id").references(() => resumes.id, { onDelete: "set null" }),
  /** F-15: profil baru dipakai setelah dikonfirmasi pengguna. */
  confirmedAt: timestamp("confirmed_at"),
  updatedAt: timestamp("updated_at").notNull().default(now),
});

export const preferences = sqliteTable(
  "preferences",
  {
    userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    jobTitles: text("job_titles_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    salaryMin: integer("salary_min").notNull().default(0),
    salaryMax: integer("salary_max").notNull().default(0),
    locations: text("locations_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    workModes: text("work_modes_json", { mode: "json" }).$type<WorkModeId[]>().notNull().default([]),
    jobTypes: text("job_types_json", { mode: "json" }).$type<JobTypeId[]>().notNull().default([]),
    minExperience: text("min_experience").$type<ExperienceId>().notNull().default("0"),
    minEducation: text("min_education").$type<EducationId>().notNull().default("sma"),
    companyBlacklist: text("company_blacklist_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    applyMode: text("apply_mode", { enum: ["tinjau", "otomatis"] }).notNull().default("tinjau"),
    dailyLimit: integer("daily_limit").notNull().default(10),
    scoreThreshold: integer("score_threshold").notNull().default(80),
    pausedAt: timestamp("paused_at"),
    quietHours: bool("quiet_hours").notNull().default(true),
    dailyDigest: bool("daily_digest").notNull().default(false),
    weights: text("weights_json", { mode: "json" }).$type<ScoreWeights>(),
    completedAt: timestamp("completed_at"),
    /** Giliran terakhir dalam pencocokan massal. Yang paling lama menunggu didahulukan. */
    matchedAt: timestamp("matched_at"),
    updatedAt: timestamp("updated_at").notNull().default(now),
  },
  (t) => [
    index("preferences_matched_idx").on(t.matchedAt),
    check("preferences_salary_chk", sql`${t.salaryMin} <= ${t.salaryMax}`),
    check("preferences_limit_chk", sql`${t.dailyLimit} between 1 and 10`),
    check("preferences_threshold_chk", sql`${t.scoreThreshold} between 80 and 100`),
  ],
);

// --- Lowongan -------------------------------------------------------------------

export const jobSources = sqliteTable(
  "job_sources",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    type: text("type", {
      enum: ["himalayas", "jobicy", "jooble", "jobstreet", "careerjet", "feed", "manual", "tautan_pengguna", "kemitraan"],
    }).notNull(),
    /** Catatan izin: nomor perjanjian, tautan ketentuan, atau bukti persetujuan. */
    permissionRef: text("permission_ref"),
    isEnabled: bool("is_enabled").notNull().default(false),
    config: text("config_json", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
    syncIntervalMinutes: integer("sync_interval_minutes").notNull().default(360),
    lastSyncAt: timestamp("last_sync_at"),
    lastError: text("last_error"),
    lastCount: integer("last_count"),
    createdAt: createdAt(),
  },
  (t) => [
    // Kriteria penerimaan: sumber aktif wajib punya catatan izin.
    check(
      "job_sources_permission_chk",
      sql`${t.isEnabled} = 0 or length(trim(coalesce(${t.permissionRef}, ''))) > 0`,
    ),
  ],
);

export const jobs = sqliteTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    sourceId: text("source_id").notNull().references(() => jobSources.id, { onDelete: "cascade" }),
    externalId: text("external_id").notNull(),
    /** Terisi untuk tautan kiriman pengguna: hanya terlihat oleh pengirimnya. */
    ownerUserId: text("owner_user_id").references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    company: text("company").notNull(),
    location: text("location").notNull().default(""),
    cities: text("cities_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    workMode: text("work_mode").$type<WorkModeId>(),
    jobType: text("job_type").$type<JobTypeId>(),
    salaryMin: integer("salary_min"),
    salaryMax: integer("salary_max"),
    /** Gaji dalam mata uang asing, misalnya "USD 20–35 per jam". */
    salaryNote: text("salary_note"),
    minExperience: real("min_experience"),
    minEducation: text("min_education").$type<EducationId>(),
    description: text("description").notNull().default(""),
    /** Agregator hanya memberi cuplikan, bukan deskripsi penuh. */
    isSnippet: bool("is_snippet").notNull().default(false),
    skills: text("skills_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    language: text("language", { enum: ["id", "en"] }).notNull().default("id"),
    url: text("url"),
    applyMethod: text("apply_method", { enum: ["email", "api", "situs"] }).notNull(),
    applyTarget: text("apply_target").notNull().default(""),
    dedupeHash: text("dedupe_hash").notNull(),
    moderation: text("moderation", { enum: ["aktif", "diblokir", "dibuka_admin"] }).notNull().default("aktif"),
    fraudReasons: text("fraud_reasons_json", { mode: "json" }).$type<string[]>().notNull().default([]),
    postedAt: timestamp("posted_at"),
    expiresAt: timestamp("expires_at").notNull(),
    closedAt: timestamp("closed_at"),
    embedding: vector("embedding"),
    embeddingModel: text("embedding_model"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at").notNull().default(now),
  },
  (t) => [
    uniqueIndex("jobs_source_external_uq").on(t.sourceId, t.externalId),
    // Semua kolom yang disaring shortlist(), supaya deskripsi dan vektor hanya dibaca untuk baris yang lolos.
    index("jobs_shortlist_idx").on(
      t.expiresAt,
      t.closedAt,
      t.moderation,
      t.workMode,
      t.minExperience,
      t.minEducation,
      t.ownerUserId,
      t.sourceId,
      t.jobType,
      t.cities,
      t.embeddingModel,
    ),
    index("jobs_dedupe_idx").on(t.dedupeHash),
    index("jobs_owner_idx").on(t.ownerUserId),
  ],
);

export const jobReports = sqliteTable(
  "job_reports",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    reason: text("reason").notNull(),
    note: text("note").notNull().default(""),
    resolvedAt: timestamp("resolved_at"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("job_reports_user_uq").on(t.jobId, t.userId)],
);

export const matches = sqliteTable(
  "matches",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    jobId: text("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    reasons: text("reasons_json", { mode: "json" }).$type<MatchReasons>().notNull(),
    state: text("state", {
      enum: ["baru", "disimpan", "dilamar", "dilewati", "tidak_relevan", "kedaluwarsa"],
    }).notNull().default("baru"),
    feedbackReason: text("feedback_reason"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at").notNull().default(now),
  },
  (t) => [
    uniqueIndex("matches_user_job_uq").on(t.userId, t.jobId),
    index("matches_user_score_idx").on(t.userId, t.state, t.score),
  ],
);

// --- Lamaran ----------------------------------------------------------------------

export const applications = sqliteTable(
  "applications",
  {
    id: text("id").primaryKey(),
    /** Kode pendek untuk perintah bot /detail. */
    code: text("code").notNull().unique(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    jobId: text("job_id").notNull().references(() => jobs.id, { onDelete: "no action" }),
    resumeId: text("resume_id").references(() => resumes.id, { onDelete: "set null" }),
    mode: text("mode", { enum: ["email", "api", "terbantu"] }).notNull(),
    status: text("status").$type<ApplicationStatus>().notNull(),
    coverLetter: text("cover_letter"),
    coverLetterBy: text("cover_letter_by", { enum: ["ai", "lokal", "pengguna"] }),
    answers: text("answers_json", { mode: "json" }).$type<{ label: string; value: string }[]>().notNull().default([]),
    replyAlias: text("reply_alias").notNull().unique(),
    approvedAt: timestamp("approved_at"),
    approvedBy: text("approved_by", { enum: ["pengguna", "otomatis"] }),
    sentAt: timestamp("sent_at"),
    // Pengiriman: klaim atomik supaya satu lamaran hanya terkirim sekali.
    sendState: text("send_state", { enum: ["menunggu", "mengirim", "terkirim", "gagal"] }).notNull().default("menunggu"),
    sendDay: text("send_day"),
    sendRound: integer("send_round").notNull().default(1),
    sendAttempts: integer("send_attempts").notNull().default(0),
    sendError: text("send_error"),
    providerMessageId: text("provider_message_id"),
    // F-36: salinan persis yang dikirim.
    sentTo: text("sent_to"),
    sentSubject: text("sent_subject"),
    sentBody: text("sent_body"),
    sentResumeName: text("sent_resume_name"),
    sentResumeSha256: text("sent_resume_sha256"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at").notNull().default(now),
  },
  (t) => [
    // F-32: maksimal satu lamaran per pengguna per lowongan.
    uniqueIndex("applications_user_job_uq").on(t.userId, t.jobId),
    index("applications_user_status_idx").on(t.userId, t.status, t.updatedAt),
    index("applications_send_day_idx").on(t.userId, t.sendDay),
    index("applications_provider_idx").on(t.providerMessageId),
  ],
);

export const applicationEvents = sqliteTable(
  "application_events",
  {
    id: text("id").primaryKey(),
    applicationId: text("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
    kind: text("kind").$type<EventKind>().notNull().default("status"),
    status: text("status").$type<ApplicationStatus>().notNull(),
    detail: text("detail").notNull().default(""),
    source: text("source").$type<EventSource>().notNull(),
    confidence: real("confidence"),
    meta: text("meta_json", { mode: "json" }).$type<EventMeta>(),
    createdAt: createdAt(),
  },
  (t) => [index("application_events_app_idx").on(t.applicationId, t.createdAt)],
);

export type EventMeta = {
  schedule?: string | null;
  nextStep?: string | null;
  reason?: string | null;
  inboundEmailId?: string;
  suggestedStatus?: ApplicationStatus;
};

export const inboundEmails = sqliteTable(
  "inbound_emails",
  {
    id: text("id").primaryKey(),
    providerId: text("provider_id").notNull().unique(),
    applicationId: text("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
    fromAddress: text("from_address").notNull(),
    subject: text("subject").notNull().default(""),
    body: text("body").notNull().default(""),
    label: text("label"),
    confidence: real("confidence"),
    forwardedAt: timestamp("forwarded_at"),
    resolvedAt: timestamp("resolved_at"),
    createdAt: createdAt(),
  },
  (t) => [index("inbound_emails_app_idx").on(t.applicationId)],
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** Satu peristiwa tepat satu notifikasi (indeks unik). */
    eventId: text("event_id").notNull().unique().references(() => applicationEvents.id, { onDelete: "cascade" }),
    state: text("state", { enum: ["menunggu", "mengirim", "terkirim", "gagal", "dilewati"] }).notNull().default("menunggu"),
    attempts: integer("attempts").notNull().default(0),
    deliverAt: timestamp("deliver_at").notNull().default(now),
    sentAt: timestamp("sent_at"),
    lastError: text("last_error"),
    readAt: timestamp("read_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("notifications_state_idx").on(t.state, t.deliverAt),
    index("notifications_user_idx").on(t.userId, t.createdAt),
  ],
);

// --- Operasional --------------------------------------------------------------------

export const queueJobs = sqliteTable(
  "queue_jobs",
  {
    id: text("id").primaryKey(),
    type: text("type").notNull(),
    payload: text("payload_json", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
    dedupeKey: text("dedupe_key").unique(),
    state: text("state", { enum: ["antre", "berjalan", "selesai", "gagal"] }).notNull().default("antre"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    runAt: timestamp("run_at").notNull().default(now),
    lockedAt: timestamp("locked_at"),
    lastError: text("last_error"),
    finishedAt: timestamp("finished_at"),
    createdAt: createdAt(),
  },
  (t) => [index("queue_jobs_due_idx").on(t.state, t.runAt)],
);

export const errorLogs = sqliteTable(
  "error_logs",
  {
    id: text("id").primaryKey(),
    scope: text("scope").notNull(),
    message: text("message").notNull(),
    detail: text("detail"),
    createdAt: createdAt(),
  },
  (t) => [index("error_logs_created_idx").on(t.createdAt)],
);

export const rateLimits = sqliteTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at").notNull(),
});

export const aiUsage = sqliteTable(
  "ai_usage",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("ai_usage_user_idx").on(t.userId, t.createdAt)],
);

/** Kotak keluar lokal: menampung email dan pesan bot saat LOCAL_MODE aktif. */
export const localOutbox = sqliteTable(
  "local_outbox",
  {
    id: text("id").primaryKey(),
    channel: text("channel", { enum: ["email", "telegram"] }).notNull(),
    recipient: text("recipient").notNull(),
    subject: text("subject").notNull().default(""),
    body: text("body").notNull(),
    meta: text("meta_json", { mode: "json" }).$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index("local_outbox_created_idx").on(t.channel, t.createdAt)],
);
