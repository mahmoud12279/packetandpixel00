import { count, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { getDictionary, hasLocale, num } from "@/lib/i18n";

export default async function AdminOverview({ params }: PageProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);

  const [[students], [courses], [enrollments], [certs]] = await Promise.all([
    db.select({ c: count() }).from(schema.users).where(eq(schema.users.role, "student")),
    db.select({ c: count() }).from(schema.courses),
    db.select({ c: count() }).from(schema.enrollments),
    db.select({ c: count() }).from(schema.certificates),
  ]);

  const stats = [
    { label: t.admin.totalStudents, value: students.c },
    { label: t.admin.totalCourses, value: courses.c },
    { label: t.admin.totalEnrollments, value: enrollments.c },
    { label: t.admin.totalCertificates, value: certs.c },
  ];

  return (
    <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="rounded-2xl border border-line bg-surface p-5">
          <dt className="text-sm text-muted">{s.label}</dt>
          <dd className="mt-2 text-4xl font-bold">{num(s.value, lang)}</dd>
        </div>
      ))}
    </dl>
  );
}
