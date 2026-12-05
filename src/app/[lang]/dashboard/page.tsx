import { Award } from "lucide-react";
import Link from "next/link";
import { and, count, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { CourseCover } from "@/components/course-card";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { promoText } from "@/lib/promo-i18n";
import { formatDate, getDictionary, hasLocale, num, pick } from "@/lib/i18n";

const { enrollments, courses, lessons, lessonProgress, certificates } = schema;

export default async function DashboardPage({ params }: PageProps<"/[lang]/dashboard">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const user = await requireUser(lang, `/${lang}/dashboard`);
  const t = getDictionary(lang);

  const enrolled = await db
    .select({ course: courses })
    .from(enrollments)
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .where(eq(enrollments.userId, user.id));

  const ids = enrolled.map((e) => e.course.id);

  const totals = ids.length
    ? await db
        .select({ courseId: lessons.courseId, c: count() })
        .from(lessons)
        .where(inArray(lessons.courseId, ids))
        .groupBy(lessons.courseId)
    : [];
  const doneRows = ids.length
    ? await db
        .select({ courseId: lessons.courseId, c: count() })
        .from(lessonProgress)
        .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
        .where(and(eq(lessonProgress.userId, user.id), inArray(lessons.courseId, ids)))
        .groupBy(lessons.courseId)
    : [];
  const total = new Map(totals.map((r) => [r.courseId, r.c]));
  const done = new Map(doneRows.map((r) => [r.courseId, r.c]));

  const certs = await db
    .select({ code: certificates.code, issuedAt: certificates.issuedAt, course: courses })
    .from(certificates)
    .innerJoin(courses, eq(courses.id, certificates.courseId))
    .where(eq(certificates.userId, user.id));
  const certified = new Set(certs.map((c) => c.course.id));

  const inProgress = enrolled.filter((e) => !certified.has(e.course.id));

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-bold sm:text-4xl">
        {t.dashboard.welcome}{lang === "ar" ? "،" : ","} {user.name.split(" ")[0]}
      </h1>
      <p className="mt-2 text-sm text-muted">
        {promoText(lang).studentId}: <span className="ltr inline-block font-mono text-text">{user.publicId}</span>
      </p>

      {enrolled.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-line p-10 text-center">
          <h2 className="text-xl font-semibold">{t.dashboard.emptyTitle}</h2>
          <p className="mt-2 text-muted">{t.dashboard.emptyBody}</p>
          <Link
            href={`/${lang}/courses`}
            className="mt-6 inline-flex h-12 items-center rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand-strong"
          >
            {t.dashboard.emptyCta}
          </Link>
        </div>
      ) : (
        <>
          {inProgress.length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-semibold">{t.dashboard.inProgress}</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {inProgress.map(({ course }) => {
                  const tt = total.get(course.id) ?? 0;
                  const dd = done.get(course.id) ?? 0;
                  const pct = tt ? Math.round((dd / tt) * 100) : 0;
                  return (
                    <Link
                      key={course.id}
                      href={`/${lang}/courses/${course.slug}/learn`}
                      className="overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-brand"
                    >
                      <CourseCover track={course.track} coverFileId={course.coverFileId} />
                      <div className="p-5">
                        <h3 className="font-semibold leading-snug">{pick(course, "title", lang)}</h3>
                        <div className="mt-4 flex justify-between text-sm text-muted">
                          <span>
                            {num(dd, lang)}/{num(tt, lang)} {t.common.lessons}
                          </span>
                          <span>{num(pct, lang)}%</span>
                        </div>
                        <div
                          className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2"
                          role="progressbar"
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          <section className="mt-12">
            <h2 className="text-xl font-semibold">{t.dashboard.certificates}</h2>
            {certs.length === 0 ? (
              <p className="mt-4 text-muted">{t.dashboard.noCertificates}</p>
            ) : (
              <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                {certs.map((c) => (
                  <li key={c.code}>
                    <Link
                      href={`/${lang}/certificate/${c.code}`}
                      className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-brand"
                    >
                      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand text-on-brand">
                        <Award size={24} aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {pick(c.course, "title", lang)}
                        </span>
                        <span className="block text-sm text-muted">
                          {formatDate(c.issuedAt, lang)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
