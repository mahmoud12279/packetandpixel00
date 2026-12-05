import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { completedLessonIds, getCourseBySlug, getLessons } from "@/lib/courses";
import { hasLocale } from "@/lib/i18n";

/** /courses/[slug]/learn sends the student to the first lesson they have not finished. */
export default async function LearnIndex({
  params,
}: PageProps<"/[lang]/courses/[slug]/learn">) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();
  const course = await getCourseBySlug(slug);
  if (!course) notFound();

  const lessons = await getLessons(course.id);
  if (lessons.length === 0) redirect(`/${lang}/courses/${slug}`);

  const user = await getUser();
  const done = user ? await completedLessonIds(user.id, course.id) : new Set<string>();
  const target = lessons.find((l) => !done.has(l.id)) ?? lessons[0];
  redirect(`/${lang}/courses/${slug}/learn/${target.id}`);
}
