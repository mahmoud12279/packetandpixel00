import { CheckCircle2, FileText, HelpCircle, Lock, PlayCircle, ScrollText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { enrollAction } from "@/app/actions/learning";
import { CourseCover } from "@/components/course-card";
import { getUser } from "@/lib/auth";
import {
  completedLessonIds,
  getCourseBySlug,
  getLessons,
  isEnrolled,
} from "@/lib/courses";
import { formatDuration, formatMoney, getDictionary, hasLocale, num, pick } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/courses/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) return {};
  const course = await getCourseBySlug(slug);
  if (!course) return {};
  return { title: pick(course, "title", lang), description: pick(course, "summary", lang) };
}

const kindIcon = {
  video: PlayCircle,
  pdf: FileText,
  text: ScrollText,
  quiz: HelpCircle,
} as const;

export default async function CoursePage({
  params,
}: PageProps<"/[lang]/courses/[slug]">) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();

  const course = await getCourseBySlug(slug);
  const user = await getUser();
  if (!course || (!course.published && user?.role !== "admin")) notFound();

  const t = getDictionary(lang);
  const lessons = await getLessons(course.id);
  const enrolled = user ? await isEnrolled(user.id, course.id) : false;
  const done = user ? await completedLessonIds(user.id, course.id) : new Set<string>();
  const totalMinutes = lessons.reduce((s, l) => s + l.minutes, 0);
  const percent = lessons.length ? Math.round((done.size / lessons.length) * 100) : 0;
  const resume = lessons.find((l) => !done.has(l.id)) ?? lessons[0];

  const kindLabel = {
    video: t.course.kindVideo,
    pdf: t.course.kindPdf,
    text: t.course.kindText,
    quiz: t.course.kindQuiz,
  };

  const cta = (
    <>
              {!user ? (
                <Link
                  href={`/${lang}/login?next=${encodeURIComponent(`/${lang}/courses/${course.slug}`)}`}
                  className="flex h-12 items-center justify-center rounded-lg bg-brand font-semibold text-on-brand hover:bg-brand-strong"
                >
                  {course.priceCents > 0 ? t.pay.buy : t.course.loginToEnroll}
                </Link>
              ) : enrolled ? (
                resume && (
                  <Link
                    href={`/${lang}/courses/${course.slug}/learn/${resume.id}`}
                    className="flex h-12 items-center justify-center rounded-lg bg-brand font-semibold text-on-brand hover:bg-brand-strong"
                  >
                    {done.size === 0 ? t.course.start : t.course.continue}
                  </Link>
                )
              ) : course.priceCents > 0 ? (
                <Link
                  href={`/${lang}/checkout/${course.slug}`}
                  className="flex h-12 items-center justify-center rounded-lg bg-brand font-semibold text-on-brand hover:bg-brand-strong"
                >
                  {t.pay.buy}
                </Link>
              ) : (
                <form action={enrollAction}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="courseId" value={course.id} />
                  <button
                    type="submit"
                    className="h-12 w-full rounded-lg bg-brand font-semibold text-on-brand hover:bg-brand-strong"
                  >
                    {t.course.enroll}
                  </button>
                </form>
              )}
    </>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
        <div>
          <p className="text-sm text-accent">
            {t.tracks[course.track]} · {t.levels[course.level]}
          </p>
          <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">
            {pick(course, "title", lang)}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted">{pick(course, "summary", lang)}</p>

          {/* On phones the buy button sits right under the summary instead of below the whole syllabus. */}
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 lg:hidden">
            {!enrolled && (
              <p className="text-3xl font-bold">
                {course.priceCents > 0 ? formatMoney(course.priceCents, lang) : t.common.free}
              </p>
            )}
            <div className="min-w-48 flex-1">{cta}</div>
          </div>

          {pick(course, "description", lang) && (
            <section className="mt-10">
              <h2 className="text-xl font-semibold">{t.course.about}</h2>
              <div className="prose-lesson mt-3 whitespace-pre-line text-muted">
                {pick(course, "description", lang)}
              </div>
            </section>
          )}

          <section className="mt-10">
            <h2 className="text-xl font-semibold">{t.course.syllabus}</h2>
            <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {lessons.map((l) => {
                const Icon = kindIcon[l.kind];
                const open = enrolled || l.freePreview || user?.role === "admin";
                const finished = done.has(l.id);
                const row = (
                  <>
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted">
                      {finished ? (
                        <CheckCircle2 size={18} className="text-ok" aria-label={t.lesson.completed} />
                      ) : (
                        <Icon size={18} aria-hidden />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{pick(l, "title", lang)}</span>
                      <span className="block text-sm text-muted">
                        {kindLabel[l.kind]} · {num(l.minutes, lang)} {t.common.minutes}
                        {l.freePreview && !enrolled ? ` · ${t.common.preview}` : ""}
                      </span>
                    </span>
                    {!open && <Lock size={16} className="shrink-0 text-muted" aria-label={t.lesson.lockedTitle} />}
                  </>
                );
                return (
                  <li key={l.id}>
                    {open ? (
                      <Link
                        href={`/${lang}/courses/${course.slug}/learn/${l.id}`}
                        className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-surface-2"
                      >
                        {row}
                      </Link>
                    ) : (
                      <div className="flex items-center gap-4 px-4 py-3.5">{row}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
            <CourseCover track={course.track} coverFileId={course.coverFileId} />
            <div className="space-y-5 p-5">
              {!enrolled && (
                <p className="hidden text-3xl font-bold lg:block">
                  {course.priceCents > 0 ? formatMoney(course.priceCents, lang) : t.common.free}
                </p>
              )}
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-muted">{t.common.lessons}</dt>
                  <dd className="text-lg font-semibold">{num(lessons.length, lang)}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t.course.totalTime}</dt>
                  <dd className="text-lg font-semibold">{formatDuration(totalMinutes, lang)}</dd>
                </div>
              </dl>

              {enrolled && (
                <div>
                  <div className="flex justify-between text-sm text-muted">
                    <span>{t.course.progress}</span>
                    <span>{num(percent, lang)}%</span>
                  </div>
                  <div
                    className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2"
                    role="progressbar"
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div className="h-full bg-brand" style={{ width: `${percent}%` }} />
                  </div>
                </div>
              )}

              <div className="hidden lg:block">{cta}</div>

              <p className="text-sm text-muted">{t.course.certificateIncluded}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
