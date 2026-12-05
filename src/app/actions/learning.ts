"use server";

import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { hasLocale } from "@/lib/i18n";
import { issueCertificateIfDone, PASS_MARK } from "@/lib/learning";

const { courses, lessons, enrollments, lessonProgress, quizQuestions } = schema;

export type QuizResult = {
  score: number;
  passed: boolean;
  /** Correct option index and explanation per question id, revealed only after submitting. */
  answers: Record<
    string,
    { correct: number; chosen: number | null; explanationEn: string; explanationAr: string }
  >;
  certificateCode?: string | null;
};

async function ensureEnrolled(userId: string, courseId: string) {
  const [row] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))
    .limit(1);
  return !!row;
}

export async function enrollAction(formData: FormData) {
  const lang = String(formData.get("lang"));
  const courseId = String(formData.get("courseId"));
  if (!hasLocale(lang)) return;

  const user = await getUser();
  if (!user) redirect(`/${lang}/login`);

  const [course] = await db
    .select()
    .from(courses)
    .where(and(eq(courses.id, courseId), eq(courses.published, true)))
    .limit(1);
  if (!course) return;
  // Paid courses are only unlocked by a confirmed order, never by this free path.
  if (course.priceCents > 0) redirect(`/${lang}/checkout/${course.slug}`);

  await db.insert(enrollments).values({ userId: user.id, courseId }).onConflictDoNothing();

  const [first] = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.courseId, courseId))
    .orderBy(asc(lessons.position))
    .limit(1);

  revalidatePath(`/${lang}/courses/${course.slug}`);
  redirect(first ? `/${lang}/courses/${course.slug}/learn/${first.id}` : `/${lang}/courses/${course.slug}`);
}

export async function completeLessonAction(formData: FormData) {
  const lang = String(formData.get("lang"));
  const lessonId = String(formData.get("lessonId"));
  if (!hasLocale(lang)) return;

  const user = await getUser();
  if (!user) redirect(`/${lang}/login`);

  const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
  if (!lesson || lesson.kind === "quiz") return; // quizzes are completed by passing them

  const [course] = await db.select().from(courses).where(eq(courses.id, lesson.courseId)).limit(1);
  if (!course) return;
  if (!(await ensureEnrolled(user.id, course.id))) return;

  await db
    .insert(lessonProgress)
    .values({ userId: user.id, lessonId })
    .onConflictDoNothing();

  const code = await issueCertificateIfDone(user.id, course.id);

  revalidatePath(`/${lang}/courses/${course.slug}`, "layout");
  revalidatePath(`/${lang}/dashboard`);
  if (code) redirect(`/${lang}/certificate/${code}`);

  const ordered = await db
    .select({ id: lessons.id, position: lessons.position })
    .from(lessons)
    .where(eq(lessons.courseId, course.id))
    .orderBy(asc(lessons.position));
  const index = ordered.findIndex((l) => l.id === lessonId);
  const next = ordered[index + 1];
  if (next) redirect(`/${lang}/courses/${course.slug}/learn/${next.id}`);
}

export async function submitQuizAction(
  lang: string,
  lessonId: string,
  answers: Record<string, number>,
): Promise<QuizResult | { error: string }> {
  if (!hasLocale(lang)) return { error: "bad_request" };
  const user = await getUser();
  if (!user) return { error: "auth" };

  const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
  if (!lesson || lesson.kind !== "quiz") return { error: "not_found" };
  if (!(await ensureEnrolled(user.id, lesson.courseId))) return { error: "forbidden" };

  const questions = await db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.lessonId, lessonId))
    .orderBy(asc(quizQuestions.position));
  if (questions.length === 0) return { error: "empty" };

  let right = 0;
  const detail: QuizResult["answers"] = {};
  for (const q of questions) {
    const chosen = Number.isInteger(answers[q.id]) ? answers[q.id] : null;
    if (chosen === q.correctIndex) right++;
    detail[q.id] = {
      correct: q.correctIndex,
      chosen,
      explanationEn: q.explanationEn,
      explanationAr: q.explanationAr,
    };
  }
  const score = Math.round((right / questions.length) * 100);
  const passed = score >= PASS_MARK;

  let certificateCode: string | null = null;
  if (passed) {
    const [existing] = await db
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, user.id), eq(lessonProgress.lessonId, lessonId)))
      .limit(1);
    if (!existing) {
      await db.insert(lessonProgress).values({ userId: user.id, lessonId, score });
    } else if ((existing.score ?? 0) < score) {
      await db
        .update(lessonProgress)
        .set({ score })
        .where(and(eq(lessonProgress.userId, user.id), eq(lessonProgress.lessonId, lessonId)));
    }
    certificateCode = await issueCertificateIfDone(user.id, lesson.courseId);
    revalidatePath(`/${lang}/dashboard`);
  }

  return { score, passed, answers: detail, certificateCode };
}
