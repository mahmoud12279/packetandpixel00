import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseCard } from "@/components/course-card";
import { listPublishedCourses } from "@/lib/courses";
import { getDictionary, hasLocale } from "@/lib/i18n";

const tracks = ["fundamentals", "networking", "defensive", "offensive", "web"] as const;
const levels = ["beginner", "intermediate", "advanced"] as const;

export default async function CoursesPage({
  params,
  searchParams,
}: PageProps<"/[lang]/courses">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const track = one(sp.track);
  const level = one(sp.level);
  const q = one(sp.q);

  const t = getDictionary(lang);
  const courses = await listPublishedCourses({ track, level, q });

  const href = (next: { track?: string; level?: string }) => {
    const p = new URLSearchParams();
    const tr = "track" in next ? next.track : track;
    const lv = "level" in next ? next.level : level;
    if (tr) p.set("track", tr);
    if (lv) p.set("level", lv);
    if (q) p.set("q", q);
    const s = p.toString();
    return `/${lang}/courses${s ? `?${s}` : ""}`;
  };

  const chip = (active: boolean) =>
    `inline-flex h-10 items-center rounded-full border px-4 text-sm transition-colors ${
      active
        ? "border-brand bg-brand font-medium text-on-brand"
        : "border-line text-muted hover:border-brand hover:text-text"
    }`;

  const filtered = !!(track || level || q);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-bold sm:text-4xl">{t.catalog.title}</h1>
      <p className="mt-2 max-w-2xl text-muted">{t.catalog.subtitle}</p>

      <form action={`/${lang}/courses`} className="mt-8 flex gap-2" role="search">
        {track && <input type="hidden" name="track" value={track} />}
        {level && <input type="hidden" name="level" value={level} />}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={t.catalog.searchPlaceholder}
          aria-label={t.catalog.searchPlaceholder}
          className="h-12 min-w-0 flex-1 rounded-lg border border-line bg-surface px-4 focus:border-brand focus:outline-none"
        />
        <button
          type="submit"
          className="h-12 rounded-lg bg-brand px-5 font-semibold text-on-brand hover:bg-brand-strong"
        >
          {t.common.search}
        </button>
      </form>

      <div className="mt-5 flex flex-wrap gap-2" aria-label={t.course.includes}>
        <Link href={href({ track: undefined })} className={chip(!track)}>
          {t.catalog.allTracks}
        </Link>
        {tracks.map((k) => (
          <Link key={k} href={href({ track: k })} className={chip(track === k)}>
            {t.tracks[k]}
          </Link>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={href({ level: undefined })} className={chip(!level)}>
          {t.catalog.allLevels}
        </Link>
        {levels.map((k) => (
          <Link key={k} href={href({ level: k })} className={chip(level === k)}>
            {t.levels[k]}
          </Link>
        ))}
      </div>

      {courses.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-line p-10 text-center">
          <p className="text-muted">{t.catalog.empty}</p>
          {filtered && (
            <Link
              href={`/${lang}/courses`}
              className="mt-4 inline-block font-medium text-accent underline underline-offset-4"
            >
              {t.catalog.clear}
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <CourseCard key={c.id} course={c} lang={lang} t={t} />
          ))}
        </div>
      )}
    </div>
  );
}
