import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () =>
  integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`);

export const users = sqliteTable(
  "users",
  {
    id: id(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["student", "admin"] })
      .notNull()
      .default("student"),
    /** Public student ID (PP-XXXXXXXX). Unique across all accounts; used to identify a student. */
    publicId: text("public_id"),
    /** Bumped on password change / "sign out everywhere"; sessions carrying an older number stop working. */
    sessionVersion: integer("session_version").notNull().default(0),
    /** Authenticator-app secret, encrypted at rest. Only set once the student confirmed a code. */
    totpSecret: text("totp_secret"),
    /** Set once the student typed the code we emailed. Null = not confirmed yet. */
    emailVerifiedAt: integer("email_verified_at", { mode: "timestamp" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("users_email_idx").on(t.email),
    uniqueIndex("users_public_id_idx").on(t.publicId),
  ],
);

export const files = sqliteTable("files", {
  id: id(),
  key: text("key").notNull(),
  originalName: text("original_name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  createdAt: createdAt(),
});

export const courses = sqliteTable(
  "courses",
  {
    id: id(),
    slug: text("slug").notNull(),
    titleEn: text("title_en").notNull(),
    titleAr: text("title_ar").notNull(),
    summaryEn: text("summary_en").notNull().default(""),
    summaryAr: text("summary_ar").notNull().default(""),
    descriptionEn: text("description_en").notNull().default(""),
    descriptionAr: text("description_ar").notNull().default(""),
    level: text("level", { enum: ["beginner", "intermediate", "advanced"] })
      .notNull()
      .default("beginner"),
    track: text("track", {
      enum: ["fundamentals", "offensive", "defensive", "networking", "web"],
    })
      .notNull()
      .default("fundamentals"),
    coverFileId: text("cover_file_id"),
    /** Price in piasters (1 EGP = 100). Zero means the course is free. */
    priceCents: integer("price_cents").notNull().default(0),
    published: integer("published", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("courses_slug_idx").on(t.slug)],
);

export const lessons = sqliteTable(
  "lessons",
  {
    id: id(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    kind: text("kind", { enum: ["video", "pdf", "text", "quiz"] })
      .notNull()
      .default("text"),
    titleEn: text("title_en").notNull(),
    titleAr: text("title_ar").notNull(),
    bodyEn: text("body_en").notNull().default(""),
    bodyAr: text("body_ar").notNull().default(""),
    videoRef: text("video_ref"),
    pdfFileId: text("pdf_file_id"),
    /** Uploaded video file (when the video is hosted here instead of embedded from a link). */
    videoFileId: text("video_file_id"),
    minutes: integer("minutes").notNull().default(5),
    freePreview: integer("free_preview", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (t) => [index("lessons_course_idx").on(t.courseId, t.position)],
);

export const quizQuestions = sqliteTable(
  "quiz_questions",
  {
    id: id(),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    promptEn: text("prompt_en").notNull(),
    promptAr: text("prompt_ar").notNull(),
    optionsEn: text("options_en", { mode: "json" }).$type<string[]>().notNull(),
    optionsAr: text("options_ar", { mode: "json" }).$type<string[]>().notNull(),
    correctIndex: integer("correct_index").notNull(),
    explanationEn: text("explanation_en").notNull().default(""),
    explanationAr: text("explanation_ar").notNull().default(""),
  },
  (t) => [index("quiz_lesson_idx").on(t.lessonId, t.position)],
);

export const enrollments = sqliteTable(
  "enrollments",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId] })],
);

export const lessonProgress = sqliteTable(
  "lesson_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    score: integer("score"),
    completedAt: integer("completed_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] })],
);

export const certificates = sqliteTable(
  "certificates",
  {
    code: text("code").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    issuedAt: integer("issued_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [uniqueIndex("cert_user_course_idx").on(t.userId, t.courseId)],
);

export const orders = sqliteTable(
  "orders",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("EGP"),
    provider: text("provider", { enum: ["paymob", "kashier", "manual", "free"] }).notNull(),
    status: text("status", {
      enum: ["pending", "awaiting_review", "paid", "failed", "rejected"],
    })
      .notNull()
      .default("pending"),
    /** Provider-side id we created (Paymob intention id, Kashier session id). */
    providerRef: text("provider_ref"),
    /** Provider transaction id, recorded once paid. Unique per provider so a callback cannot be replayed. */
    providerTxnId: text("provider_txn_id"),
    phone: text("phone"),
    /** Promo code applied to this order (code is copied so it survives the promo being deleted). */
    promoCodeId: text("promo_code_id"),
    promoCode: text("promo_code"),
    discountCents: integer("discount_cents").notNull().default(0),
    receiptFileId: text("receipt_file_id"),
    createdAt: createdAt(),
    paidAt: integer("paid_at", { mode: "timestamp" }),
  },
  (t) => [
    index("orders_user_idx").on(t.userId),
    index("orders_status_idx").on(t.status),
    uniqueIndex("orders_txn_idx").on(t.provider, t.providerTxnId),
  ],
);

export type Order = typeof orders.$inferSelect;
export type User = typeof users.$inferSelect;
export type Course = typeof courses.$inferSelect;
export type Lesson = typeof lessons.$inferSelect;
export type QuizQuestion = typeof quizQuestions.$inferSelect;

/** Failed-attempt counters used to throttle login and password-reset requests. */
export const throttle = sqliteTable("throttle", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: integer("window_start").notNull(),
});

/** One-time password reset links. Only the SHA-256 of the token is stored. */
export const passwordResets = sqliteTable(
  "password_resets",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    usedAt: integer("used_at", { mode: "timestamp" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("password_resets_hash_idx").on(t.tokenHash)],
);

export const promoCodes = sqliteTable(
  "promo_codes",
  {
    id: id(),
    code: text("code").notNull(),
    kind: text("kind", { enum: ["percent", "fixed"] }).notNull(),
    /** Percent (1-100) or an amount in piasters, depending on `kind`. */
    value: integer("value").notNull(),
    /** Total redemptions allowed across all students. Null means unlimited. */
    maxUses: integer("max_uses"),
    perUserLimit: integer("per_user_limit").notNull().default(1),
    expiresAt: integer("expires_at", { mode: "timestamp" }),
    /** Null means the code works on every course. */
    courseId: text("course_id"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("promo_code_idx").on(t.code)],
);

/** Security events: sign-ins, password changes, 2FA, admin actions. Read-only for admins. */
export const auditLog = sqliteTable(
  "audit_log",
  {
    id: id(),
    at: integer("at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
    userId: text("user_id"),
    action: text("action").notNull(),
    ip: text("ip"),
    detail: text("detail"),
  },
  (t) => [index("audit_at_idx").on(t.at), index("audit_user_idx").on(t.userId)],
);

/** One-time 2FA recovery codes (stored hashed). */
export const recoveryCodes = sqliteTable(
  "recovery_codes",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    usedAt: integer("used_at", { mode: "timestamp" }),
  },
  (t) => [index("recovery_user_idx").on(t.userId)],
);

/** The emailed 6-digit code that confirms an address. One live code per user; only its hash is stored. */
export const emailVerifications = sqliteTable("email_verifications", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
});

/** Questions under a lesson. parentId null = a question, otherwise a reply in that thread. */
export const lessonQuestions = sqliteTable(
  "lesson_questions",
  {
    id: id(),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    parentId: text("parent_id"),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("lq_lesson_idx").on(t.lessonId, t.createdAt), index("lq_parent_idx").on(t.parentId)],
);
