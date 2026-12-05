import "server-only";
import { randomBytes } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import { db, schema } from "@/db";

const { lessons, lessonProgress, certificates } = schema;

export const PASS_MARK = 70;

function newCertificateCode() {
  // Unambiguous characters only, so a code can be read aloud or typed from print.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(10);
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return `PP-${out.slice(0, 5)}-${out.slice(5, 10)}`;
}

/** Issue a certificate once every lesson in the course is complete. Returns the code if issued or existing. */
export async function issueCertificateIfDone(userId: string, courseId: string) {
  const [total] = await db
    .select({ c: count() })
    .from(lessons)
    .where(eq(lessons.courseId, courseId));
  if (!total || total.c === 0) return null;

  const [done] = await db
    .select({ c: count() })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
    .where(and(eq(lessonProgress.userId, userId), eq(lessons.courseId, courseId)));
  if ((done?.c ?? 0) < total.c) return null;

  const [existing] = await db
    .select()
    .from(certificates)
    .where(and(eq(certificates.userId, userId), eq(certificates.courseId, courseId)))
    .limit(1);
  if (existing) return existing.code;

  const code = newCertificateCode();
  await db
    .insert(certificates)
    .values({ code, userId, courseId })
    .onConflictDoNothing();
  return code;
}
