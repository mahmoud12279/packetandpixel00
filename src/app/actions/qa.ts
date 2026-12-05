"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { getUser, isAdmin } from "@/lib/auth";
import { isEnrolled } from "@/lib/courses";
import { growth } from "@/lib/growth-i18n";
import { hasLocale, type Locale } from "@/lib/i18n";
import { mailEnabled, sendMail } from "@/lib/mail";
import { limit } from "@/lib/throttle";

export type QaState = { error?: string; ok?: boolean };
const localeOf = (v: FormDataEntryValue | null): Locale => (hasLocale(String(v)) ? (String(v) as Locale) : "ar");

/** Who may post: students enrolled in the course, and admins. */
async function canPost(user: NonNullable<Awaited<ReturnType<typeof getUser>>>, courseId: string) {
  return isAdmin(user) || (await isEnrolled(user.id, courseId));
}

function clean(raw: FormDataEntryValue | null, g: ReturnType<typeof growth>): { body?: string; error?: string } {
  const body = String(raw ?? "").replace(/\r\n/g, "\n").trim();
  if (!body) return { error: g.qaEmptyBody };
  if (body.length > 2000) return { error: g.qaTooLong };
  return { body };
}

async function post(formData: FormData, parentId: string | null): Promise<QaState> {
  const lang = localeOf(formData.get("lang"));
  const g = growth(lang);
  const user = await getUser();
  if (!user) return { error: g.qaLocked };
  const lessonId = String(formData.get("lessonId") ?? "");
  const [lesson] = await db.select().from(schema.lessons).where(eq(schema.lessons.id, lessonId)).limit(1);
  if (!lesson) return { error: g.qaLocked };
  if (!(await canPost(user, lesson.courseId))) return { error: g.qaLocked };

  const c = clean(formData.get("body"), g);
  if (c.error) return { error: c.error };
  // 10 posts an hour per student (admins are not limited), so the thread cannot be flooded.
  if (!isAdmin(user) && (await limit(`qa:${user.id}`, 10, 3600))) return { error: g.qaTooMany };

  let parent: typeof schema.lessonQuestions.$inferSelect | undefined;
  if (parentId) {
    [parent] = await db
      .select()
      .from(schema.lessonQuestions)
      .where(and(eq(schema.lessonQuestions.id, parentId), eq(schema.lessonQuestions.lessonId, lessonId), isNull(schema.lessonQuestions.parentId)))
      .limit(1);
    if (!parent) return { error: g.qaLocked };
    // Students can only reply inside their own question; staff can answer any.
    if (!isAdmin(user) && parent.userId !== user.id) return { error: g.qaLocked };
  }

  await db.insert(schema.lessonQuestions).values({
    lessonId,
    courseId: lesson.courseId,
    userId: user.id,
    parentId,
    body: c.body!,
  });

  // Tell the student when the instructor answers (best-effort, only when email is set up).
  if (parent && isAdmin(user) && parent.userId !== user.id && mailEnabled()) {
    const [asker] = await db.select().from(schema.users).where(eq(schema.users.id, parent.userId)).limit(1);
    const [course] = await db.select().from(schema.courses).where(eq(schema.courses.id, lesson.courseId)).limit(1);
    if (asker && course) {
      const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
      const url = `${base}/${lang}/courses/${course.slug}/learn/${lesson.id}`;
      void sendMail(
        asker.email,
        lang === "ar" ? "رد على سؤالك في packetandpixel" : "Your question was answered on packetandpixel",
        lang === "ar" ? `الأستاذ رد على سؤالك. شوف الرد هنا:\n${url}` : `The instructor replied to your question. Read it here:\n${url}`,
      );
    }
  }

  const [course] = await db.select({ slug: schema.courses.slug }).from(schema.courses).where(eq(schema.courses.id, lesson.courseId)).limit(1);
  revalidatePath(`/${lang}/courses/${course?.slug}/learn/${lessonId}`);
  revalidatePath(`/${lang}/admin/questions`);
  return { ok: true };
}

export async function askQuestionAction(_: QaState, formData: FormData) {
  return post(formData, null);
}

export async function replyAction(_: QaState, formData: FormData) {
  return post(formData, String(formData.get("parentId") ?? ""));
}

/** Delete a post. Admins can delete any; students only their own. Deleting a question removes its replies. */
export async function deletePostAction(formData: FormData) {
  const user = await getUser();
  if (!user) return;
  const id = String(formData.get("id") ?? "");
  const [row] = await db.select().from(schema.lessonQuestions).where(eq(schema.lessonQuestions.id, id)).limit(1);
  if (!row || (!isAdmin(user) && row.userId !== user.id)) return;
  if (!row.parentId) await db.delete(schema.lessonQuestions).where(eq(schema.lessonQuestions.parentId, id));
  await db.delete(schema.lessonQuestions).where(eq(schema.lessonQuestions.id, id));
  const lang = localeOf(formData.get("lang"));
  const [course] = await db.select({ slug: schema.courses.slug }).from(schema.courses).where(eq(schema.courses.id, row.courseId)).limit(1);
  revalidatePath(`/${lang}/courses/${course?.slug}/learn/${row.lessonId}`);
  revalidatePath(`/${lang}/admin/questions`);
}
