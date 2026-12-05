"use server";

import bcrypt from "bcryptjs";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getUser, isAdmin } from "@/lib/auth";
import { account } from "@/lib/account-i18n";
import { hasLocale, type Locale } from "@/lib/i18n";
import { sendMail } from "@/lib/mail";
import { siteUrl } from "@/lib/payments/config";
import { clear, clientIp, hit, isLimited } from "@/lib/throttle";
import { verifyTurnstile } from "@/lib/turnstile";
import { growth } from "@/lib/growth-i18n";
import { audit } from "@/lib/audit";
import { passwordProblem } from "@/lib/security";
import { sec } from "@/lib/security-i18n";

export type ResetState = { error?: string; sent?: boolean; done?: boolean; link?: string; email?: string };

const CODE_MINUTES = 15;

const HOUR = 60 * 60;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const localeOf = (v: FormDataEntryValue | null): Locale => (hasLocale(String(v)) ? (String(v) as Locale) : "ar");

/** Creates a one-hour link for `userId` and invalidates links issued before it. */
async function issueLink(userId: string, lang: Locale) {
  const token = randomBytes(32).toString("base64url");
  await db.delete(schema.passwordResets).where(eq(schema.passwordResets.userId, userId));
  await db.insert(schema.passwordResets).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + HOUR * 1000),
  });
  return `${siteUrl()}/${lang}/reset/${token}`;
}

/** A 6-digit code, valid 15 minutes. Only its hash (tied to the account) is stored; any older code stops working. */
const codeHash = (userId: string, code: string) => hashToken(`code:${userId}:${code}`);
async function issueCode(userId: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.delete(schema.passwordResets).where(eq(schema.passwordResets.userId, userId));
  await db.insert(schema.passwordResets).values({
    userId,
    tokenHash: codeHash(userId, code),
    expiresAt: new Date(Date.now() + CODE_MINUTES * 60 * 1000),
  });
  return code;
}

export async function requestResetAction(_: ResetState, formData: FormData): Promise<ResetState> {
  if (!(await verifyTurnstile(formData.get("cf-turnstile-response")))) return { error: growth(localeOf(formData.get("lang"))).captchaFail };
  const lang = localeOf(formData.get("lang"));
  const t = account(lang);
  const email = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  // Same answer whether or not the address exists, so this cannot be used to discover accounts.
  if (!email.success) return { sent: true, email: String(formData.get("email") ?? "").slice(0, 160) };

  const ip = await clientIp();
  const keys = [`forgot:ip:${ip}`, `forgot:email:${email.data}`];
  for (const key of keys) {
    if (await isLimited(key, key.startsWith("forgot:ip") ? 10 : 3, HOUR)) return { error: t.tooMany };
  }
  for (const key of keys) await hit(key, HOUR);

  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email.data)).limit(1);
  if (user) {
    const code = await issueCode(user.id);
    await sendMail(user.email, t.mailSubject, t.mailBody(code));
    await audit("reset_code_sent", { userId: user.id });
  }
  return { sent: true, email: email.data };
}

export async function resetPasswordAction(_: ResetState, formData: FormData): Promise<ResetState> {
  const lang = localeOf(formData.get("lang"));
  const t = account(lang);
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password !== confirm) return { error: t.mismatch };
  const problem = passwordProblem(password);
  if (problem) {
    const m = sec(lang);
    return { error: { short: m.pwShort, long: m.pwLong, common: m.pwCommon, personal: m.pwPersonal, simple: m.pwSimple }[problem] };
  }
  if (await isLimited(`reset:ip:${await clientIp()}`, 20, HOUR)) return { error: t.tooMany };
  await hit(`reset:ip:${await clientIp()}`, HOUR);

  const [row] = await db
    .select()
    .from(schema.passwordResets)
    .where(
      and(
        eq(schema.passwordResets.tokenHash, hashToken(token)),
        isNull(schema.passwordResets.usedAt),
        gt(schema.passwordResets.expiresAt, new Date()),
      ),
    )
    .limit(1);
  if (!row) return { error: t.badLink };

  const passwordHash = await bcrypt.hash(password, 12);
  // Claim the link first; if two requests race, only one of them gets a row back.
  const claimed = await db
    .update(schema.passwordResets)
    .set({ usedAt: new Date() })
    .where(and(eq(schema.passwordResets.id, row.id), isNull(schema.passwordResets.usedAt)))
    .returning({ id: schema.passwordResets.id });
  if (claimed.length === 0) return { error: t.badLink };

  // Every existing session dies with the old password.
  await db
    .update(schema.users)
    .set({ passwordHash, sessionVersion: sql`${schema.users.sessionVersion} + 1` })
    .where(eq(schema.users.id, row.userId));
  await audit("password_reset", { userId: row.userId });
  const [u] = await db.select({ email: schema.users.email }).from(schema.users).where(eq(schema.users.id, row.userId)).limit(1);
  if (u) await clear(`login:email:${u.email}`);
  return { done: true };
}

/** Admin only: makes a reset link to hand to a student when email is not set up. */
export async function adminResetLinkAction(_: ResetState, formData: FormData): Promise<ResetState> {
  const me = await getUser();
  if (!isAdmin(me)) return { error: "forbidden" };
  const lang = localeOf(formData.get("lang"));
  const userId = String(formData.get("userId") ?? "");
  const [user] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!user) return { error: "not found" };
  await audit("reset_link_admin", { userId: me?.id, detail: `target ${user.id}` });
  return { link: await issueLink(user.id, lang) };
}

/** Finish a reset with the emailed code. Wrong guesses are limited so the 6 digits cannot be brute-forced. */
export async function resetWithCodeAction(_: ResetState, formData: FormData): Promise<ResetState> {
  const lang = localeOf(formData.get("lang"));
  const t = account(lang);
  const email = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const sent = email.success ? email.data : "";
  const keep = { email: sent };

  if (!email.success || !/^\d{6}$/.test(code)) return { ...keep, error: t.badCode };
  if (password !== confirm) return { ...keep, error: t.mismatch };
  const problem = passwordProblem(password, { email: email.data });
  if (problem) {
    const m = sec(lang);
    return { ...keep, error: { short: m.pwShort, long: m.pwLong, common: m.pwCommon, personal: m.pwPersonal, simple: m.pwSimple }[problem] };
  }

  // 5 wrong codes per account and 20 per address in 15 minutes, then the code is burned.
  const ip = await clientIp();
  const userKey = `resetcode:email:${email.data}`;
  const ipKey = `resetcode:ip:${ip}`;
  if ((await isLimited(userKey, 5, CODE_MINUTES * 60)) || (await isLimited(ipKey, 20, CODE_MINUTES * 60))) {
    return { ...keep, error: t.tooMany };
  }

  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email.data)).limit(1);
  const [row] = user
    ? await db
        .select()
        .from(schema.passwordResets)
        .where(
          and(
            eq(schema.passwordResets.userId, user.id),
            eq(schema.passwordResets.tokenHash, codeHash(user.id, code)),
            isNull(schema.passwordResets.usedAt),
            gt(schema.passwordResets.expiresAt, new Date()),
          ),
        )
        .limit(1)
    : [];
  if (!user || !row) {
    await hit(userKey, CODE_MINUTES * 60);
    await hit(ipKey, CODE_MINUTES * 60);
    await audit("reset_code_fail", { userId: user?.id, detail: email.data });
    return { ...keep, error: t.badCode };
  }

  const claimed = await db
    .update(schema.passwordResets)
    .set({ usedAt: new Date() })
    .where(and(eq(schema.passwordResets.id, row.id), isNull(schema.passwordResets.usedAt)))
    .returning({ id: schema.passwordResets.id });
  if (claimed.length === 0) return { ...keep, error: t.badCode };

  await db
    .update(schema.users)
    .set({
      passwordHash: await bcrypt.hash(password, 12),
      sessionVersion: sql`${schema.users.sessionVersion} + 1`,
    })
    .where(eq(schema.users.id, user.id));
  await audit("password_reset", { userId: user.id, detail: "code" });
  await clear(userKey);
  await clear(`login:email:${user.email}`);
  return { done: true };
}
