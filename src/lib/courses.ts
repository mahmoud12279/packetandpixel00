import "server-only";
import { and, asc, count, desc, eq, inArray, sql, sum } from "drizzle-orm";
import { db, schema } from "@/db";

const { courses, lessons, enrollments, lessonProgress } = schema;

export type CourseWithStats = typeof courses.$inferSelect & {
  lessonCount: number;
  totalMinutes: number;
};

async function withStats(rows: (typeof courses.$inferSelect)[]) {
  if (rows.length === 0) return [] as CourseWithStats[];
  const stats = await db
    .select({
      courseId: lessons.courseId,
      lessonCount: count(),
      totalMinutes: sum(lessons.minutes),
    })
    .from(lessons)
    .where(
      inArray(
        lessons.courseId,
        rows.map((r) => r.id),
      ),
    )
    .groupBy(lessons.courseId);
  const byId = new Map(stats.map((s) => [s.courseId, s]));
  return rows.map((r) => ({
    ...r,
    lessonCount: byId.get(r.id)?.lessonCount ?? 0,
    totalMinutes: Number(byId.get(r.id)?.totalMinutes ?? 0),
  }));
}

export async function listPublishedCourses(filters?: {
  track?: string;
  level?: string;
  q?: string;
  limit?: number;
}) {
  const where = [eq(courses.published, true)];
  const tracks = ["fundamentals", "offensive", "defensive", "networking", "web"] as const;
  const levels = ["beginner", "intermediate", "advanced"] as const;
  const track = tracks.find((t) => t === filters?.track);
  const level = levels.find((l) => l === filters?.level);
  if (track) where.push(eq(courses.track, track));
  if (level) where.push(eq(courses.level, level));
  const q = filters?.q?.trim().toLowerCase();
  if (q) {
    const like = `%${q.replace(/[%_]/g, "")}%`;
    where.push(
      sql`(lower(${courses.titleEn}) like ${like} or ${courses.titleAr} like ${like} or lower(${courses.summaryEn}) like ${like} or ${courses.summaryAr} like ${like})`,
    );
  }
  const rows = await db
    .select()
    .from(courses)
    .where(and(...where))
    .orderBy(desc(courses.createdAt))
    .limit(filters?.limit ?? 100);
  return withStats(rows);
}

export async function listAllCourses() {
  const rows = await db.select().from(courses).orderBy(desc(courses.createdAt));
  return withStats(rows);
}

export async function getCourseBySlug(slug: string) {
  const [row] = await db.select().from(courses).where(eq(courses.slug, slug)).limit(1);
  return row ?? null;
}

export async function getCourseById(id: string) {
  const [row] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
  return row ?? null;
}

export async function getLessons(courseId: string) {
  return db
    .select()
    .from(lessons)
    .where(eq(lessons.courseId, courseId))
    .orderBy(asc(lessons.position));
}

export async function isEnrolled(userId: string, courseId: string) {
  const [row] = await db
    .select({ c: count() })
    .from(enrollments)
    .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)));
  return (row?.c ?? 0) > 0;
}

export async function completedLessonIds(userId: string, courseId: string) {
  const rows = await db
    .select({ lessonId: lessonProgress.lessonId })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
    .where(and(eq(lessonProgress.userId, userId), eq(lessons.courseId, courseId)));
  return new Set(rows.map((r) => r.lessonId));
}

export async function enrollmentCount(courseId: string) {
  const [row] = await db
    .select({ c: count() })
    .from(enrollments)
    .where(eq(enrollments.courseId, courseId));
  return row?.c ?? 0;
}
