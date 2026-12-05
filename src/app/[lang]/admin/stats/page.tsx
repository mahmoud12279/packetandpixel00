import { and, count, countDistinct, desc, eq, gte, sum } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { ago } from "@/lib/clock";
import { growth } from "@/lib/growth-i18n";
import { formatDate, formatMoney, hasLocale, num, pick } from "@/lib/i18n";

const WEEK = 7 * 24 * 3600;

export default async function AdminStats({ params }: PageProps<"/[lang]/admin/stats">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const g = growth(lang);
  const since = ago(WEEK);

  const [[revenue], [students], [active], [certs]] = await Promise.all([
    db
      .select({ total: sum(schema.orders.amountCents), n: count() })
      .from(schema.orders)
      .where(eq(schema.orders.status, "paid")),
    db.select({ c: count() }).from(schema.users).where(eq(schema.users.role, "student")),
    db
      .select({ c: countDistinct(schema.lessonProgress.userId) })
      .from(schema.lessonProgress)
      .where(gte(schema.lessonProgress.completedAt, since)),
    db.select({ c: count() }).from(schema.certificates),
  ]);

  const courseRows = await db.select().from(schema.courses).orderBy(schema.courses.createdAt);
  const lessonCounts = await db
    .select({ courseId: schema.lessons.courseId, n: count() })
    .from(schema.lessons)
    .groupBy(schema.lessons.courseId);
  const enrolled = await db
    .select({ courseId: schema.enrollments.courseId, n: count() })
    .from(schema.enrollments)
    .groupBy(schema.enrollments.courseId);
  const finished = await db
    .select({ courseId: schema.certificates.courseId, n: count() })
    .from(schema.certificates)
    .groupBy(schema.certificates.courseId);
  const earned = await db
    .select({ courseId: schema.orders.courseId, total: sum(schema.orders.amountCents) })
    .from(schema.orders)
    .where(eq(schema.orders.status, "paid"))
    .groupBy(schema.orders.courseId);
  // Lessons finished by people who are enrolled, per course (a lesson finished before a refund does not count).
  const done = await db
    .select({ courseId: schema.lessons.courseId, n: count() })
    .from(schema.lessonProgress)
    .innerJoin(schema.lessons, eq(schema.lessons.id, schema.lessonProgress.lessonId))
    .innerJoin(
      schema.enrollments,
      and(eq(schema.enrollments.userId, schema.lessonProgress.userId), eq(schema.enrollments.courseId, schema.lessons.courseId)),
    )
    .groupBy(schema.lessons.courseId);

  const by = <T extends { courseId: string }>(rows: T[]) => new Map(rows.map((r) => [r.courseId, r]));
  const L = by(lessonCounts), E = by(enrolled), F = by(finished), R = by(earned), D = by(done);

  const recent = await db
    .select({
      at: schema.lessonProgress.completedAt,
      student: schema.users.name,
      userId: schema.users.id,
      titleEn: schema.lessons.titleEn,
      titleAr: schema.lessons.titleAr,
    })
    .from(schema.lessonProgress)
    .innerJoin(schema.users, eq(schema.users.id, schema.lessonProgress.userId))
    .innerJoin(schema.lessons, eq(schema.lessons.id, schema.lessonProgress.lessonId))
    .orderBy(desc(schema.lessonProgress.completedAt))
    .limit(15);

  const cards = [
    { label: g.statsRevenue, value: formatMoney(Number(revenue.total ?? 0), lang) },
    { label: g.statsPaid, value: num(revenue.n, lang) },
    { label: g.statsStudents, value: num(students.c, lang) },
    { label: g.statsActive, value: num(active.c, lang) },
    { label: g.statsCerts, value: num(certs.c, lang) },
  ];

  return (
    <div className="space-y-10">
      <h2 className="text-2xl font-semibold">{g.statsTitle}</h2>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-line bg-surface p-5">
            <dt className="text-sm text-muted">{c.label}</dt>
            <dd className="mt-2 text-2xl font-bold sm:text-3xl" data-testid="stat">{c.value}</dd>
          </div>
        ))}
      </dl>

      <section>
        <h3 className="mb-3 text-lg font-semibold">{g.statsByCourse}</h3>
        {courseRows.length === 0 ? (
          <p className="text-muted">{g.statsNoCourses}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-line text-muted">
                <tr>
                  {[g.course, g.enrolled, g.completed, g.avgProgress, g.revenue].map((h) => (
                    <th key={h} className="px-4 py-3 text-start font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {courseRows.map((c) => {
                  const n = E.get(c.id)?.n ?? 0;
                  const total = (L.get(c.id)?.n ?? 0) * n;
                  const pct = total ? Math.round(((D.get(c.id)?.n ?? 0) / total) * 100) : 0;
                  return (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-medium">{pick(c, "title", lang)}</td>
                      <td className="px-4 py-3">{num(n, lang)}</td>
                      <td className="px-4 py-3">{num(F.get(c.id)?.n ?? 0, lang)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${pct}%`}>
                            <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
                          </div>
                          <span>{num(pct, lang)}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">{formatMoney(Number(R.get(c.id)?.total ?? 0), lang)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h3 className="mb-3 text-lg font-semibold">{g.statsRecent}</h3>
        {recent.length === 0 ? (
          <p className="text-muted">{g.noActivity}</p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface text-sm">
            {recent.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span>
                  <Link href={`/${lang}/admin/students/${r.userId}`} className="font-medium text-accent underline underline-offset-4">{r.student}</Link>
                  {" - "}
                  {pick(r, "title", lang)}
                </span>
                <span className="text-muted">{formatDate(r.at, lang)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
