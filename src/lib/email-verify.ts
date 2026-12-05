import "server-only";
import { createHash, randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { growth } from "./growth-i18n";
import type { Locale } from "./i18n";
import { mailEnabled, sendMail } from "./mail";

const MINUTES = 15;
const hash = (userId: string, code: string) => createHash("sha256").update(`verify:${userId}:${code}`).digest("hex");

/**
 * Confirmation only applies when the site can actually send email (SMTP set), so a missing mail
 * setup never locks students out. Admins are exempt so the owner can always get in.
 */
export function needsVerification(user: { role: string; emailVerifiedAt: Date | null }): boolean {
  return mailEnabled() && user.role !== "admin" && !user.emailVerifiedAt;
}

/** Makes a fresh code (older ones stop working) and emails it. Returns false if the email could not be sent. */
export async function sendVerificationCode(user: { id: string; email: string }, lang: Locale): Promise<boolean> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db
    .insert(schema.emailVerifications)
    .values({ userId: user.id, codeHash: hash(user.id, code), expiresAt: new Date(Date.now() + MINUTES * 60_000) })
    .onConflictDoUpdate({
      target: schema.emailVerifications.userId,
      set: { codeHash: hash(user.id, code), expiresAt: new Date(Date.now() + MINUTES * 60_000) },
    });
  const g = growth(lang);
  return sendMail(user.email, g.verifyMailSubject, g.verifyMail(code));
}

/** Checks the typed code and, on success, burns it and marks the address confirmed. */
export async function confirmCode(userId: string, code: string): Promise<boolean> {
  const [row] = await db.select().from(schema.emailVerifications).where(eq(schema.emailVerifications.userId, userId)).limit(1);
  if (!row || row.expiresAt.getTime() < Date.now() || row.codeHash !== hash(userId, code)) return false;
  // Burn the code first; a parallel request that loses this race gets zero rows and fails.
  const burned = await db
    .delete(schema.emailVerifications)
    .where(eq(schema.emailVerifications.userId, userId))
    .returning({ id: schema.emailVerifications.userId });
  if (burned.length === 0) return false;
  await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, userId));
  return true;
}
