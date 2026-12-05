import { asc, desc, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { growth } from "@/lib/growth-i18n";
import { formatDate, hasLocale, pick } from "@/lib/i18n";

export default async function AdminQuestions({ params, searchParams }: PageProps<"/[lang]/admin/questions">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const all = sp.all === "1";
  const g = growth(lang);

  const qs = await db
    .select({
      id: schema.lessonQuestions.id,
      body: schema.lessonQuestions.body,
      at: schema.lessonQuestions.createdAt,
      student: schema.users.name,
      lessonId: schema.lessons.id,
      lessonEn: schema.lessons.titleEn,
      lessonAr: schema.lessons.titleAr,
      slug: schema.courses.slug,
    })
    .from(schema.lessonQuestions)
    .innerJoin(schema.users, eq(schema.users.id, schema.lessonQuestions.userId))
    .innerJoin(schema.lessons, eq(schema.lessons.id, schema.lessonQuestions.lessonId))
    .innerJoin(schema.courses, eq(schema.courses.id, schema.lessonQuestions.courseId))
    .where(isNull(schema.lessonQuestions.parentId))
    .orderBy(desc(schema.lessonQuestions.createdAt))
    .limit(200);

  const staffReplies = await db
    .select({ parentId: schema.lessonQuestions.parentId })
    .from(schema.lessonQuestions)
    .innerJoin(schema.users, eq(schema.users.id, schema.lessonQuestions.userId))
    .where(eq(schema.users.role, "admin"))
    .orderBy(asc(schema.lessonQuestions.createdAt));
  const answered = new Set(staffReplies.map((r) => r.parentId));
  const rows = qs.filter((q) => all || !answered.has(q.id));
  const base = `/${lang}/admin/questions`;

  return (
    <div>
      <h2 className="text-2xl font-semibold">{g.qaInbox}</h2>
      <div className="mt-4 flex gap-2 text-sm">
        <Link href={base} className={`rounded-full border px-4 py-1.5 ${!all ? "border-brand bg-brand/15" : "border-line"}`}>{g.qaUnanswered}</Link>
        <Link href={`${base}?all=1`} className={`rounded-full border px-4 py-1.5 ${all ? "border-brand bg-brand/15" : "border-line"}`}>{g.qaAll}</Link>
      </div>
      {rows.length === 0 ? (
        <p className="mt-8 text-muted">{g.qaNone}</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {rows.map((q) => (
            <li key={q.id} className="rounded-xl border border-line bg-surface p-4" data-testid="inbox-item">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
                <span>{q.student} - {pick({ titleEn: q.lessonEn, titleAr: q.lessonAr }, "title", lang)}</span>
                <span>{formatDate(q.at, lang)} {answered.has(q.id) ? `- ${g.qaAnswered}` : ""}</span>
              </div>
              <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words">{q.body}</p>
              <Link href={`/${lang}/courses/${q.slug}/learn/${q.lessonId}`} className="mt-2 inline-block text-sm font-medium text-accent underline underline-offset-4">{g.qaOpen}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
