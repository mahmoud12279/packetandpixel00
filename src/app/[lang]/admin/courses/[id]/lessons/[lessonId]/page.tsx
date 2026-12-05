import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteLessonAction } from "@/app/actions/admin";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { LessonForm } from "@/components/admin/lesson-form";
import { QuestionForm } from "@/components/admin/question-form";
import { db, schema } from "@/db";
import { getDictionary, hasLocale, pick } from "@/lib/i18n";

export default async function EditLesson({
  params,
}: PageProps<"/[lang]/admin/courses/[id]/lessons/[lessonId]">) {
  const { lang, id, lessonId } = await params;
  if (!hasLocale(lang)) notFound();

  const [lesson] = await db
    .select()
    .from(schema.lessons)
    .where(eq(schema.lessons.id, lessonId))
    .limit(1);
  if (!lesson || lesson.courseId !== id) notFound();

  const t = getDictionary(lang);
  const [pdf] = lesson.pdfFileId
    ? await db.select().from(schema.files).where(eq(schema.files.id, lesson.pdfFileId)).limit(1)
    : [];
  const [video] = lesson.videoFileId
    ? await db.select().from(schema.files).where(eq(schema.files.id, lesson.videoFileId)).limit(1)
    : [];
  const questions =
    lesson.kind === "quiz"
      ? await db
          .select()
          .from(schema.quizQuestions)
          .where(eq(schema.quizQuestions.lessonId, lesson.id))
          .orderBy(asc(schema.quizQuestions.position))
      : [];

  return (
    <div className="max-w-3xl">
      <Link
        href={`/${lang}/admin/courses/${id}`}
        className="text-sm text-muted hover:text-text"
      >
        ← {t.common.back}
      </Link>
      <h2 className="mb-6 mt-3 text-xl font-semibold">
        {t.admin.editLesson}: {pick(lesson, "title", lang)}
      </h2>

      <LessonForm
        lang={lang}
        courseId={id}
        t={t}
        lesson={{
          id: lesson.id,
          kind: lesson.kind,
          titleEn: lesson.titleEn,
          titleAr: lesson.titleAr,
          bodyEn: lesson.bodyEn,
          bodyAr: lesson.bodyAr,
          minutes: lesson.minutes,
          freePreview: lesson.freePreview,
          videoRef: lesson.videoRef ?? "",
          videoFileId: lesson.videoFileId,
          videoName: video?.originalName ?? null,
          pdfFileId: lesson.pdfFileId,
          pdfName: pdf?.originalName ?? null,
        }}
      />

      {lesson.kind === "quiz" && (
        <section className="mt-12">
          <h3 className="text-lg font-semibold">{t.admin.questions}</h3>
          <div className="mt-5 space-y-5">
            {questions.map((q) => (
              <QuestionForm key={q.id} lang={lang} lessonId={lesson.id} t={t} question={q} />
            ))}
            <QuestionForm lang={lang} lessonId={lesson.id} t={t} />
          </div>
        </section>
      )}

      <form action={deleteLessonAction} className="mt-12 border-t border-line pt-6">
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="courseId" value={id} />
        <input type="hidden" name="lessonId" value={lesson.id} />
        <ConfirmButton
          message={t.admin.deleteConfirm}
          className="text-sm font-medium text-bad underline underline-offset-4"
        >
          {t.common.delete}
        </ConfirmButton>
      </form>
    </div>
  );
}
