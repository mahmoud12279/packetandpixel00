import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  HelpCircle,
  Lock,
  PlayCircle,
  ScrollText,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { completeLessonAction } from "@/app/actions/learning";
import { LessonQA } from "@/components/lesson-qa";
import { QuizPlayer } from "@/components/quiz-player";
import { RichText } from "@/components/rich-text";
import { db, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { completedLessonIds, getCourseBySlug, getLessons, isEnrolled } from "@/lib/courses";
import { getDictionary, hasLocale, num, pick } from "@/lib/i18n";
import { media } from "@/lib/media-i18n";
import { videoEmbedUrl } from "@/lib/video";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/courses/[slug]/learn/[lessonId]">): Promise<Metadata> {
  const { lang, lessonId } = await params;
  if (!hasLocale(lang)) return {};
  const [lesson] = await db
    .select()
    .from(schema.lessons)
    .where(eq(schema.lessons.id, lessonId))
    .limit(1);
  return lesson ? { title: pick(lesson, "title", lang) } : {};
}

const kindIcon = { video: PlayCircle, pdf: FileText, text: ScrollText, quiz: HelpCircle } as const;

export default async function LessonPage({
  params,
}: PageProps<"/[lang]/courses/[slug]/learn/[lessonId]">) {
  const { lang, slug, lessonId } = await params;
  if (!hasLocale(lang)) notFound();

  const course = await getCourseBySlug(slug);
  if (!course) notFound();
  const user = await getUser();
  if (!course.published && user?.role !== "admin") notFound();

  const lessons = await getLessons(course.id);
  const index = lessons.findIndex((l) => l.id === lessonId);
  if (index === -1) notFound();
  const lesson = lessons[index];
  const prev = lessons[index - 1];
  const next = lessons[index + 1];

  const t = getDictionary(lang);
  const enrolled = user ? await isEnrolled(user.id, course.id) : false;
  const isAdmin = user?.role === "admin";
  const canView = enrolled || lesson.freePreview || isAdmin;
  const done = user ? await completedLessonIds(user.id, course.id) : new Set<string>();
  const finished = done.has(lesson.id);

  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const BackArrow = lang === "ar" ? ArrowRight : ArrowLeft;
  const lessonHref = (id: string) => `/${lang}/courses/${course.slug}/learn/${id}`;

  const questions =
    canView && lesson.kind === "quiz"
      ? await db
          .select()
          .from(schema.quizQuestions)
          .where(eq(schema.quizQuestions.lessonId, lesson.id))
          .orderBy(asc(schema.quizQuestions.position))
      : [];

  const embed = lesson.kind === "video" ? videoEmbedUrl(lesson.videoRef) : null;
  const body = pick(lesson, "body", lang);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <Link
        href={`/${lang}/courses/${course.slug}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"
      >
        <BackArrow size={16} aria-hidden />
        {pick(course, "title", lang)}
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_320px]">
        <article className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight sm:text-3xl">
            {pick(lesson, "title", lang)}
          </h1>

          {!canView ? (
            <div className="mt-8 rounded-2xl border border-line bg-surface p-8 text-center">
              <Lock className="mx-auto text-muted" size={28} aria-hidden />
              <h2 className="mt-3 text-lg font-semibold">{t.lesson.lockedTitle}</h2>
              <p className="mt-1 text-muted">{t.lesson.locked}</p>
              <Link
                href={
                  user
                    ? `/${lang}/courses/${course.slug}`
                    : `/${lang}/login?next=${encodeURIComponent(lessonHref(lesson.id))}`
                }
                className="mt-5 inline-flex h-12 items-center rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand-strong"
              >
                {user ? t.course.enroll : t.nav.login}
              </Link>
            </div>
          ) : (
            <div className="mt-6 space-y-8">
              {lesson.kind === "video" && lesson.videoFileId && (
                <video
                  controls
                  playsInline
                  preload="metadata"
                  controlsList="nodownload"
                  src={`/api/files/${lesson.videoFileId}`}
                  title={pick(lesson, "title", lang)}
                  className="aspect-video w-full rounded-2xl border border-line bg-black"
                />
              )}

              {lesson.kind === "video" &&
                !lesson.videoFileId &&
                (embed ? (
                  <div className="aspect-video overflow-hidden rounded-2xl border border-line bg-black">
                    <iframe
                      src={embed}
                      title={pick(lesson, "title", lang)}
                      loading="lazy"
                      allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                      className="size-full"
                    />
                  </div>
                ) : (
                  <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">
                    {t.lesson.noVideo}
                  </p>
                ))}

              {lesson.kind === "pdf" &&
                (lesson.pdfFileId ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-3">
                      <a
                        href={`/api/files/${lesson.pdfFileId}?download=1`}
                        className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 font-semibold text-on-brand hover:bg-brand-strong"
                      >
                        <Download size={18} aria-hidden />
                        {t.lesson.downloadPdf}
                      </a>
                      <a
                        href={`/api/files/${lesson.pdfFileId}`}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex h-11 items-center rounded-lg border border-line px-5 font-medium hover:border-brand"
                      >
                        {t.lesson.openPdf}
                      </a>
                    </div>
                    <iframe
                      src={`/api/files/${lesson.pdfFileId}`}
                      title={pick(lesson, "title", lang)}
                      className="hidden h-[75vh] w-full rounded-2xl border border-line bg-surface md:block"
                    />
                  </div>
                ) : (
                  <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">
                    {t.lesson.noPdf}
                  </p>
                ))}

              {lesson.kind === "quiz" && (
                <QuizPlayer
                  key={lesson.id}
                  lang={lang}
                  lessonId={lesson.id}
                  nextHref={next ? lessonHref(next.id) : null}
                  questions={questions.map((q) => ({
                    id: q.id,
                    prompt: pick(q, "prompt", lang),
                    options: (lang === "ar" && q.optionsAr.length ? q.optionsAr : q.optionsEn) as string[],
                  }))}
                  labels={{
                    question: t.quiz.question,
                    of: t.quiz.of,
                    submit: t.quiz.submit,
                    passMark: t.quiz.passMark,
                    passed: t.quiz.passed,
                    failed: t.quiz.failed,
                    yourScore: t.quiz.yourScore,
                    retry: t.quiz.retry,
                    explanation: t.quiz.explanation,
                    answerAll: t.quiz.answerAll,
                    passedBody: t.quiz.passedBody,
                    failedBody: t.quiz.failedBody,
                    loading: t.common.loading,
                    nextLesson: t.lesson.nextLesson,
                    certificate: t.certificate.title,
                  }}
                />
              )}

              {body && <RichText text={body} />}

              {lesson.kind !== "pdf" && lesson.kind !== "quiz" && lesson.pdfFileId && (
                <section className="rounded-2xl border border-line bg-surface p-5">
                  <h2 className="flex items-center gap-2 font-semibold">
                    <FileText size={18} className="text-muted" aria-hidden />
                    {media(lang).materials}
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <a
                      href={`/api/files/${lesson.pdfFileId}?download=1`}
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 font-semibold text-on-brand hover:bg-brand-strong"
                    >
                      <Download size={18} aria-hidden />
                      {t.lesson.downloadPdf}
                    </a>
                    <a
                      href={`/api/files/${lesson.pdfFileId}`}
                      target="_blank"
                      rel="noopener"
                      className="inline-flex h-11 items-center rounded-lg border border-line px-5 font-medium hover:border-brand"
                    >
                      {t.lesson.openPdf}
                    </a>
                  </div>
                </section>
              )}

              {lesson.kind !== "quiz" && enrolled && (
                <form action={completeLessonAction}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="lessonId" value={lesson.id} />
                  {finished ? (
                    <p className="inline-flex items-center gap-2 text-ok">
                      <CheckCircle2 size={18} aria-hidden />
                      {t.lesson.completed}
                    </p>
                  ) : (
                    <button
                      type="submit"
                      className="h-12 rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand-strong"
                    >
                      {next ? t.lesson.markComplete : t.lesson.finishCourse}
                    </button>
                  )}
                </form>
              )}
            </div>
          )}

          <nav className="mt-10 flex justify-between gap-3 border-t border-line pt-6" aria-label="Lessons">
            {prev ? (
              <Link
                href={lessonHref(prev.id)}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-line px-4 text-sm hover:border-brand"
              >
                <BackArrow size={16} aria-hidden />
                {t.lesson.prevLesson}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link
                href={lessonHref(next.id)}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-line px-4 text-sm hover:border-brand"
              >
                {t.lesson.nextLesson}
                <Arrow size={16} aria-hidden />
              </Link>
            )}
          </nav>

          {canView && (
            <LessonQA
              lang={lang}
              lessonId={lesson.id}
              viewer={user ? { id: user.id, role: user.role } : null}
              canPost={enrolled || isAdmin}
            />
          )}
        </article>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <details className="group rounded-2xl border border-line bg-surface lg:open" open>
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3.5 font-semibold">
              {t.lesson.courseContent}
              <span className="text-sm font-normal text-muted">
                {num(done.size, lang)}/{num(lessons.length, lang)}
              </span>
            </summary>
            <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto border-t border-line">
              {lessons.map((l) => {
                const Icon = kindIcon[l.kind];
                const active = l.id === lesson.id;
                const open = enrolled || l.freePreview || isAdmin;
                return (
                  <li key={l.id}>
                    <Link
                      href={lessonHref(l.id)}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-surface-2 ${active ? "bg-surface-2 font-medium" : ""}`}
                    >
                      {done.has(l.id) ? (
                        <CheckCircle2 size={16} className="shrink-0 text-ok" aria-label={t.lesson.completed} />
                      ) : open ? (
                        <Icon size={16} className="shrink-0 text-muted" aria-hidden />
                      ) : (
                        <Lock size={16} className="shrink-0 text-muted" aria-hidden />
                      )}
                      <span className="min-w-0 flex-1 truncate">{pick(l, "title", lang)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </details>
        </aside>
      </div>
    </div>
  );
}
