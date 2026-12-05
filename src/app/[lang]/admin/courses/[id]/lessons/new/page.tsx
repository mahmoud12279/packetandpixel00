import { notFound } from "next/navigation";
import { LessonForm } from "@/components/admin/lesson-form";
import { getCourseById } from "@/lib/courses";
import { getDictionary, hasLocale } from "@/lib/i18n";

export default async function NewLesson({
  params,
  searchParams,
}: PageProps<"/[lang]/admin/courses/[id]/lessons/new">) {
  const { lang, id } = await params;
  const sp = await searchParams;
  const wanted = Array.isArray(sp.kind) ? sp.kind[0] : sp.kind;
  const kind = (["video", "pdf", "text", "quiz"] as const).find((k) => k === wanted) ?? "video";
  if (!hasLocale(lang)) notFound();
  const course = await getCourseById(id);
  if (!course) notFound();
  const t = getDictionary(lang);

  return (
    <div className="max-w-3xl">
      <h2 className="mb-6 text-xl font-semibold">{t.admin.addLesson}</h2>
      <LessonForm
        lang={lang}
        courseId={course.id}
        t={t}
        lesson={{
          kind,
          titleEn: "",
          titleAr: "",
          bodyEn: "",
          bodyAr: "",
          minutes: 10,
          freePreview: false,
          videoRef: "",
          videoFileId: null,
          videoName: null,
          pdfFileId: null,
          pdfName: null,
        }}
      />
    </div>
  );
}
