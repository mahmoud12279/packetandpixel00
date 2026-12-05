import { Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listAllCourses } from "@/lib/courses";
import { getDictionary, hasLocale, num, pick } from "@/lib/i18n";

export default async function AdminCourses({ params }: PageProps<"/[lang]/admin/courses">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  const courses = await listAllCourses();

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold">{t.admin.courses}</h2>
        <Link
          href={`/${lang}/admin/courses/new`}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 font-semibold text-on-brand hover:bg-brand-strong"
        >
          <Plus size={18} aria-hidden />
          {t.admin.newCourse}
        </Link>
      </div>

      {courses.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-line p-10 text-center text-muted">
          {t.admin.noCourses}
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {courses.map((c) => (
            <li key={c.id}>
              <Link
                href={`/${lang}/admin/courses/${c.id}`}
                className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-surface-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{pick(c, "title", lang)}</span>
                  <span className="block text-sm text-muted">
                    {t.tracks[c.track]} · {num(c.lessonCount, lang)} {t.common.lessons}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                    c.published ? "bg-ok/15 text-ok" : "bg-surface-2 text-muted"
                  }`}
                >
                  {c.published ? t.admin.published : t.admin.draft}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
