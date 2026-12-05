import { notFound } from "next/navigation";
import { CourseForm } from "@/components/admin/course-form";
import { getDictionary, hasLocale } from "@/lib/i18n";
import { media } from "@/lib/media-i18n";

export default async function NewCourse({ params }: PageProps<"/[lang]/admin/courses/new">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);

  return (
    <div className="max-w-3xl">
      <h2 className="text-xl font-semibold">{t.admin.newCourse}</h2>
      <p className="mb-6 mt-1 text-sm text-muted">{media(lang).newCourseHint}</p>
      <CourseForm lang={lang} t={t} />
    </div>
  );
}
