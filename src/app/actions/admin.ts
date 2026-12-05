"use server";

import { and, asc, count, eq, max, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { getUser, isAdmin } from "@/lib/auth";
import { deleteFile } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { getDictionary, hasLocale, type Locale } from "@/lib/i18n";

const { users, courses, lessons, quizQuestions, files } = schema;

export type FormState = { error?: string; ok?: boolean };

async function assertAdmin() {
  const user = await getUser();
  if (!user || !isAdmin(user)) throw new Error("forbidden");
  return user;
}

function langOf(formData: FormData): Locale {
  const v = String(formData.get("lang") ?? "");
  return hasLocale(v) ? v : "ar";
}

const text = (max: number) => z.string().trim().max(max);
const checkbox = (v: FormDataEntryValue | null) => v === "on" || v === "true";

/* ---------------------------------- courses --------------------------------- */

const courseSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80),
  titleEn: text(160).min(2),
  titleAr: text(160).min(2),
  summaryEn: text(400),
  summaryAr: text(400),
  descriptionEn: text(8000),
  descriptionAr: text(8000),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  track: z.enum(["fundamentals", "offensive", "defensive", "networking", "web"]),
  priceEgp: z.coerce.number().min(0).max(100000),
  coverFileId: z.string().trim().max(64).optional(),
});

export async function saveCourseAction(_: FormState, formData: FormData): Promise<FormState> {
  await assertAdmin();
  const lang = langOf(formData);
  const d = getDictionary(lang);
  const t = d.admin;
  const id = String(formData.get("id") ?? "");

  const parsed = courseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const bad = parsed.error.issues[0]?.path[0];
    return { error: bad === "slug" ? t.slugHint : `${d.common.required}: ${String(bad)}` };
  }
  const { priceEgp, coverFileId, ...rest } = parsed.data;
  const values = { ...rest, priceCents: Math.round(priceEgp * 100), coverFileId: coverFileId || null };

  const [clash] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(id ? and(eq(courses.slug, values.slug), ne(courses.id, id)) : eq(courses.slug, values.slug))
    .limit(1);
  if (clash) return { error: `${t.slug}: ${values.slug} (taken)` };

  if (id) {
    const [old] = await db.select({ c: courses.coverFileId }).from(courses).where(eq(courses.id, id)).limit(1);
    await db.update(courses).set(values).where(eq(courses.id, id));
    if (old?.c && old.c !== values.coverFileId) await removeFileRecord(old.c);
    revalidatePath(`/${lang}`, "layout");
    return { ok: true };
  }
  const [row] = await db.insert(courses).values(values).returning({ id: courses.id });
  redirect(`/${lang}/admin/courses/${row.id}`);
}

export async function togglePublishAction(formData: FormData) {
  await assertAdmin();
  const lang = langOf(formData);
  const id = String(formData.get("id"));
  const [course] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
  if (!course) return;
  await db.update(courses).set({ published: !course.published }).where(eq(courses.id, id));
  revalidatePath(`/${lang}`, "layout");
}

export async function deleteCourseAction(formData: FormData) {
  await assertAdmin();
  const lang = langOf(formData);
  const id = String(formData.get("id"));
  const [cv] = await db.select({ c: courses.coverFileId }).from(courses).where(eq(courses.id, id)).limit(1);
  const attached = await db
    .select({ pdf: lessons.pdfFileId, video: lessons.videoFileId })
    .from(lessons)
    .where(eq(lessons.courseId, id));
  await db.delete(courses).where(eq(courses.id, id));
  if (cv?.c) await removeFileRecord(cv.c);
  for (const p of attached) {
    if (p.pdf) await removeFileRecord(p.pdf);
    if (p.video) await removeFileRecord(p.video);
  }
  revalidatePath(`/${lang}`, "layout");
  redirect(`/${lang}/admin/courses`);
}

/* ---------------------------------- lessons --------------------------------- */

const lessonSchema = z.object({
  kind: z.enum(["video", "pdf", "text", "quiz"]),
  titleEn: text(160).min(2),
  titleAr: text(160).min(2),
  bodyEn: text(20000),
  bodyAr: text(20000),
  minutes: z.coerce.number().int().min(1).max(600),
  // Only video lessons render this field, so it is absent from the form for other kinds.
  videoRef: text(400).optional(),
});

async function removeFileRecord(fileId: string) {
  const [file] = await db.select().from(files).where(eq(files.id, fileId)).limit(1);
  if (!file) return;
  await db.delete(files).where(eq(files.id, fileId));
  await deleteFile(file.key);
}

export async function saveLessonAction(_: FormState, formData: FormData): Promise<FormState> {
  await assertAdmin();
  const lang = langOf(formData);
  const d = getDictionary(lang);
  const courseId = String(formData.get("courseId"));
  const lessonId = String(formData.get("lessonId") ?? "");

  const parsed = lessonSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: `${d.common.required}: ${String(parsed.error.issues[0]?.path[0])}` };
  }
  const v = parsed.data;
  const freePreview = checkbox(formData.get("freePreview"));
  const pdfFileId = String(formData.get("pdfFileId") ?? "") || null;
  const videoFileId = String(formData.get("videoFileId") ?? "") || null;

  const values = {
    kind: v.kind,
    titleEn: v.titleEn,
    titleAr: v.titleAr,
    bodyEn: v.bodyEn,
    bodyAr: v.bodyAr,
    minutes: v.minutes,
    freePreview,
    // An uploaded video wins over a pasted link; the two are never kept together.
    videoFileId: v.kind === "video" ? videoFileId : null,
    videoRef: v.kind === "video" && !videoFileId ? v.videoRef || null : null,
    // A PDF can be the lesson itself, or extra material attached to a video or text lesson.
    pdfFileId: v.kind === "quiz" ? null : pdfFileId,
  };

  if (lessonId) {
    const [old] = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
    await db.update(lessons).set(values).where(eq(lessons.id, lessonId));
    // Remove an old file once it was replaced or the lesson no longer uses it.
    if (old?.pdfFileId && old.pdfFileId !== values.pdfFileId) await removeFileRecord(old.pdfFileId);
    if (old?.videoFileId && old.videoFileId !== values.videoFileId) await removeFileRecord(old.videoFileId);
    revalidatePath(`/${lang}`, "layout");
    return { ok: true };
  }

  const [top] = await db
    .select({ m: max(lessons.position) })
    .from(lessons)
    .where(eq(lessons.courseId, courseId));
  const [row] = await db
    .insert(lessons)
    .values({ ...values, courseId, position: (top?.m ?? -1) + 1 })
    .returning({ id: lessons.id });
  revalidatePath(`/${lang}`, "layout");
  redirect(`/${lang}/admin/courses/${courseId}/lessons/${row.id}`);
}

export async function deleteLessonAction(formData: FormData) {
  await assertAdmin();
  const lang = langOf(formData);
  const lessonId = String(formData.get("lessonId"));
  const courseId = String(formData.get("courseId"));
  const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
  await db.delete(lessons).where(eq(lessons.id, lessonId));
  if (lesson?.pdfFileId) await removeFileRecord(lesson.pdfFileId);
  if (lesson?.videoFileId) await removeFileRecord(lesson.videoFileId);
  revalidatePath(`/${lang}`, "layout");
  redirect(`/${lang}/admin/courses/${courseId}`);
}

export async function moveLessonAction(formData: FormData) {
  await assertAdmin();
  const lang = langOf(formData);
  const lessonId = String(formData.get("lessonId"));
  const delta = formData.get("direction") === "up" ? -1 : 1;

  const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
  if (!lesson) return;

  const ordered = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.courseId, lesson.courseId))
    .orderBy(asc(lessons.position));
  const from = ordered.findIndex((l) => l.id === lessonId);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= ordered.length) return;

  // Re-number the whole list so positions stay unique and gap-free.
  const next = ordered.map((l) => l.id);
  [next[from], next[to]] = [next[to], next[from]];
  for (const [position, id] of next.entries()) {
    await db.update(lessons).set({ position }).where(eq(lessons.id, id));
  }
  revalidatePath(`/${lang}`, "layout");
}

/* ------------------------------- quiz questions ------------------------------ */

const lines = (value: FormDataEntryValue | null) =>
  String(value ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

export async function saveQuestionAction(_: FormState, formData: FormData): Promise<FormState> {
  await assertAdmin();
  const lang = langOf(formData);
  const d = getDictionary(lang);
  const t = d.admin;
  const lessonId = String(formData.get("lessonId"));
  const questionId = String(formData.get("questionId") ?? "");

  const promptEn = String(formData.get("promptEn") ?? "").trim();
  const promptAr = String(formData.get("promptAr") ?? "").trim();
  const optionsEn = lines(formData.get("optionsEn"));
  let optionsAr = lines(formData.get("optionsAr"));
  const correct = Number(formData.get("correct"));

  if (!promptEn || !promptAr) return { error: d.common.required };
  if (optionsEn.length < 2 || optionsEn.length > 8) return { error: t.optionsEn };
  if (optionsAr.length === 0) optionsAr = optionsEn;
  if (optionsAr.length !== optionsEn.length) return { error: t.optionsAr };
  if (!Number.isInteger(correct) || correct < 1 || correct > optionsEn.length) {
    return { error: t.correctOption };
  }

  const values = {
    promptEn,
    promptAr,
    optionsEn,
    optionsAr,
    correctIndex: correct - 1,
    explanationEn: String(formData.get("explanationEn") ?? "").trim().slice(0, 1000),
    explanationAr: String(formData.get("explanationAr") ?? "").trim().slice(0, 1000),
  };

  if (questionId) {
    await db.update(quizQuestions).set(values).where(eq(quizQuestions.id, questionId));
  } else {
    const [top] = await db
      .select({ m: max(quizQuestions.position) })
      .from(quizQuestions)
      .where(eq(quizQuestions.lessonId, lessonId));
    await db.insert(quizQuestions).values({ ...values, lessonId, position: (top?.m ?? -1) + 1 });
  }
  revalidatePath(`/${lang}`, "layout");
  return { ok: true };
}

export async function deleteQuestionAction(formData: FormData) {
  await assertAdmin();
  const lang = langOf(formData);
  await db.delete(quizQuestions).where(eq(quizQuestions.id, String(formData.get("questionId"))));
  revalidatePath(`/${lang}`, "layout");
}

/* ---------------------------------- students --------------------------------- */

export async function setRoleAction(formData: FormData) {
  const me = await assertAdmin();
  const lang = langOf(formData);
  const userId = String(formData.get("userId"));
  const role = formData.get("role") === "admin" ? "admin" : "student";
  if (userId === me.id) return; // never let an admin lock themselves out

  if (role === "student") {
    const [admins] = await db.select({ c: count() }).from(users).where(eq(users.role, "admin"));
    if ((admins?.c ?? 0) <= 1) return;
  }
  await db.update(users).set({ role }).where(eq(users.id, userId));
  await audit("role_change", { userId: me.id, detail: `${userId} -> ${role}` });
  revalidatePath(`/${lang}/admin/students`);
}
