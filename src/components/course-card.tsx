import { Clock, Layers } from "lucide-react";
import Link from "next/link";
import type { Dict } from "@/dictionaries/en";
import type { CourseWithStats } from "@/lib/courses";
import { formatDuration, formatMoney, num, pick, type Locale } from "@/lib/i18n";

/** Each track gets a distinct arrangement of the logo's pixel squares as its cover. */
const patterns: Record<string, number[]> = {
  fundamentals: [1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1],
  offensive: [0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0],
  defensive: [1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1],
  networking: [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0],
  web: [0, 0, 1, 1, 1, 0, 1, 0, 0, 1, 0, 1],
};

export function CourseCover({ track, coverFileId }: { track: string; coverFileId?: string | null }) {
  if (coverFileId) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/files/${coverFileId}`}
        alt=""
        loading="lazy"
        className="aspect-[3/1] w-full bg-surface-2 object-cover"
      />
    );
  }
  const cells = patterns[track] ?? patterns.fundamentals;
  return (
    <div
      aria-hidden
      className="grid aspect-[3/1] grid-cols-6 gap-1.5 bg-surface-2 p-4"
    >
      {cells.map((on, i) => (
        <span
          key={i}
          className={`rounded-[3px] ${on ? "bg-brand" : "bg-line/60"} ${i % 5 === 0 && on ? "opacity-60" : ""}`}
        />
      ))}
    </div>
  );
}

export function CourseCard({
  course,
  lang,
  t,
}: {
  course: CourseWithStats;
  lang: Locale;
  t: Dict;
}) {
  return (
    <Link
      href={`/${lang}/courses/${course.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-brand"
    >
      <CourseCover track={course.track} coverFileId={course.coverFileId} />
      <div className="flex flex-1 flex-col p-5">
        <p className="text-sm text-accent">
          {t.tracks[course.track]} · {t.levels[course.level]}
        </p>
        <h3 className="mt-2 text-lg font-semibold leading-snug">
          {pick(course, "title", lang)}
        </h3>
        <p className="mt-2 line-clamp-3 text-sm text-muted">
          {pick(course, "summary", lang)}
        </p>
        <div className="mt-auto flex items-center gap-4 pt-5 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Layers size={15} aria-hidden />
            {num(course.lessonCount, lang)} {t.common.lessons}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock size={15} aria-hidden />
            {formatDuration(course.totalMinutes, lang)}
          </span>
          <span className="ms-auto font-semibold text-text">
            {course.priceCents > 0 ? formatMoney(course.priceCents, lang) : t.common.free}
          </span>
        </div>
      </div>
    </Link>
  );
}
