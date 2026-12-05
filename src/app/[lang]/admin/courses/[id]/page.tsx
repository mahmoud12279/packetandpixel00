import { ArrowDown, ArrowUp, FileText, HelpCircle, PlayCircle, ScrollText } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  deleteCourseAction,
  moveLessonAction,
  togglePublishAction,
} from "@/app/actions/admin";
import { CourseForm } from "@/components/admin/course-form";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { getCourseById, getLessons } from "@/lib/courses";
import { getDictionary, hasLocale, num, pick } from "@/lib/i18n";
import { media } from "@/lib/media-i18n";

export default async function EditCourse({
  params,
}: PageProps<"/[lang]/admin/courses/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const course = await getCourseById(id);
  if (!course) notFound();

  const t = getDictionary(lang);
  const lessons = await getLessons(course.id);
  const m = media(lang);
  const base = `/${lang}/admin/courses/${course.id}/lessons/new`;
  const adders = [
    { kind: "video", label: m.addVideo, Icon: PlayCircle, primary: true },
    { kind: "pdf", label: m.addPdf, Icon: FileText, primary: true },
    { kind: "text", label: m.addText, Icon: ScrollText, primary: false },
    { kind: "quiz", label: m.addQuiz, Icon: HelpCircle, primary: false },
  ] as const;
  const kindLabel = {
    video: t.course.kindVideo,
    pdf: t.course.kindPdf,
    text: t.course.kindText,
    quiz: t.course.kindQuiz,
  };

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_380px]">
      <div className="min-w-0 max-w-3xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{t.admin.editCourse}</h2>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/${lang}/courses/${course.slug}`}
              className="inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm hover:border-brand"
            >
              {t.common.preview}
            </Link>
            <form action={togglePublishAction}>
              <input type="hidden" name="lang" value={lang} />
              <input type="hidden" name="id" value={course.id} />
              <button
                type="submit"
                className={`h-10 rounded-lg px-4 text-sm font-semibold ${
                  course.published
                    ? "border border-line hover:border-brand"
                    : "bg-brand text-on-brand hover:bg-brand-strong"
                }`}
              >
                {course.published ? t.admin.unpublish : t.admin.publish}
              </button>
            </form>
          </div>
        </div>

        <CourseForm lang={lang} t={t} course={course} />

        <form action={deleteCourseAction} className="mt-12 border-t border-line pt-6">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="id" value={course.id} />
          <ConfirmButton
            message={t.admin.deleteConfirm}
            className="text-sm font-medium text-bad underline underline-offset-4"
          >
            {t.common.delete}
          </ConfirmButton>
        </form>
      </div>

      <aside className="order-first lg:order-none">
        <h2 className="text-xl font-semibold">{t.admin.lessonsHeading}</h2>
        <p className="mt-1 text-sm text-muted">{m.contentIntro}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {adders.map(({ kind, label, Icon, primary }) => (
            <Link
              key={kind}
              href={`${base}?kind=${kind}`}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold ${
                primary
                  ? "bg-brand text-on-brand hover:bg-brand-strong"
                  : "border border-line hover:border-brand"
              }`}
            >
              <Icon size={16} aria-hidden />
              {label}
            </Link>
          ))}
        </div>

        <ol className="mt-5 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {lessons.map((l, i) => (
            <li key={l.id} className="flex items-center gap-2 pe-2 ps-4">
              <Link
                href={`/${lang}/admin/courses/${course.id}/lessons/${l.id}`}
                className="min-w-0 flex-1 py-3"
              >
                <span className="block truncate text-sm font-medium">{pick(l, "title", lang)}</span>
                <span className="block text-xs text-muted">
                  {kindLabel[l.kind]} · {num(l.minutes, lang)} {t.common.minutes}
                </span>
              </Link>
              <div className="flex shrink-0">
                {(["up", "down"] as const).map((dir) => {
                  const disabled = dir === "up" ? i === 0 : i === lessons.length - 1;
                  const Icon = dir === "up" ? ArrowUp : ArrowDown;
                  return (
                    <form key={dir} action={moveLessonAction}>
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="lessonId" value={l.id} />
                      <input type="hidden" name="direction" value={dir} />
                      <button
                        type="submit"
                        disabled={disabled}
                        aria-label={dir === "up" ? t.admin.moveUp : t.admin.moveDown}
                        className="grid size-10 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text disabled:opacity-30"
                      >
                        <Icon size={16} aria-hidden />
                      </button>
                    </form>
                  );
                })}
              </div>
            </li>
          ))}
          {lessons.length === 0 && (
            <li className="p-6 text-center text-sm text-muted">{m.noLessonsYet}</li>
          )}
        </ol>
      </aside>
    </div>
  );
}
