import { count, desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { growth } from "@/lib/growth-i18n";
import { formatDate, formatMoney, getDictionary, hasLocale, num, pick } from "@/lib/i18n";
import { promoText } from "@/lib/promo-i18n";
import { ensurePublicId } from "@/lib/student-id";

export default async function AdminStudent({ params }: PageProps<"/[lang]/admin/students/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const g = growth(lang);
  const t = getDictionary(lang);
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
  if (!user) notFound();
  const publicId = user.publicId ?? (await ensurePublicId(user.id));

  const enrolls = await db
    .select({ course: schema.courses, since: schema.enrollments.createdAt })
    .from(schema.enrollments)
    .innerJoin(schema.courses, eq(schema.courses.id, schema.enrollments.courseId))
    .where(eq(schema.enrollments.userId, id))
    .orderBy(desc(schema.enrollments.createdAt));
  const courseIds = enrolls.map((e) => e.course.id);

  const totals = courseIds.length
    ? await db
        .select({ courseId: schema.lessons.courseId, n: count() })
        .from(schema.lessons)
        .where(inArray(schema.lessons.courseId, courseIds))
        .groupBy(schema.lessons.courseId)
    : [];
  const progress = await db
    .select({ courseId: schema.lessons.courseId, at: schema.lessonProgress.completedAt })
    .from(schema.lessonProgress)
    .innerJoin(schema.lessons, eq(schema.lessons.id, schema.lessonProgress.lessonId))
    .where(eq(schema.lessonProgress.userId, id));
  const certs = await db.select().from(schema.certificates).where(eq(schema.certificates.userId, id));
  const orders = await db
    .select({ order: schema.orders, title: schema.courses.titleEn, titleAr: schema.courses.titleAr })
    .from(schema.orders)
    .innerJoin(schema.courses, eq(schema.courses.id, schema.orders.courseId))
    .where(eq(schema.orders.userId, id))
    .orderBy(desc(schema.orders.createdAt));

  const total = new Map(totals.map((r) => [r.courseId, r.n]));
  const p = promoText(lang);
  const th = "px-4 py-3 text-start font-medium";
  return (
    <div className="space-y-8">
      <Link href={`/${lang}/admin/students`} className="text-sm text-accent underline underline-offset-4">{g.studentBack}</Link>
      <header>
        <h2 className="text-2xl font-semibold">{user.name}</h2>
        <p className="ltr mt-1 text-muted">{user.email}</p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-muted">{p.studentId}</dt><dd className="ltr font-mono">{publicId}</dd></div>
          <div><dt className="text-muted">{g.studentJoined}</dt><dd>{formatDate(user.createdAt, lang)}</dd></div>
          <div><dt className="text-muted">{g.status}</dt><dd>{user.emailVerifiedAt || user.role === "admin" ? g.verifiedBadge : g.unverifiedBadge}</dd></div>
        </dl>
      </header>

      <section>
        <h3 className="mb-3 text-lg font-semibold">{g.studentProgress}</h3>
        {enrolls.length === 0 ? (
          <p className="text-muted">{g.noEnrollments}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-line text-muted">
                <tr>{[g.course, g.avgProgress, g.lastSeen, g.certificate].map((h) => <th key={h} className={th}>{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {enrolls.map(({ course }) => {
                  const mine = progress.filter((x) => x.courseId === course.id);
                  const all = total.get(course.id) ?? 0;
                  const pct = all ? Math.round((mine.length / all) * 100) : 0;
                  const last = mine.reduce<Date | null>((m, x) => (!m || x.at > m ? x.at : m), null);
                  const cert = certs.find((c) => c.courseId === course.id);
                  return (
                    <tr key={course.id}>
                      <td className="px-4 py-3 font-medium">{pick(course, "title", lang)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${pct}%`}>
                            <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
                          </div>
                          <span>{num(mine.length, lang)}/{num(all, lang)} {g.lessonsDone}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted">{last ? formatDate(last, lang) : "-"}</td>
                      <td className="px-4 py-3">
                        {cert ? <Link href={`/${lang}/certificate/${cert.code}`} className="ltr font-mono text-xs text-accent underline underline-offset-4">{cert.code}</Link> : "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h3 className="mb-3 text-lg font-semibold">{g.studentOrders}</h3>
        {orders.length === 0 ? (
          <p className="text-muted">{g.noOrders}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="border-b border-line text-muted">
                <tr>{[g.course, g.amount, g.status, g.when].map((h) => <th key={h} className={th}>{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map(({ order, title, titleAr }) => (
                  <tr key={order.id}>
                    <td className="px-4 py-3">{lang === "ar" ? titleAr || title : title}</td>
                    <td className="px-4 py-3">{formatMoney(order.amountCents, lang)}</td>
                    <td className="px-4 py-3">{t.pay.status[order.status]}</td>
                    <td className="px-4 py-3 text-muted">{formatDate(order.createdAt, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
