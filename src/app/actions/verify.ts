"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { getUser, isAdmin } from "@/lib/auth";
import { confirmCode, sendVerificationCode } from "@/lib/email-verify";
import { growth } from "@/lib/growth-i18n";
import { hasLocale, type Locale } from "@/lib/i18n";
import { clear, clientIp, hit, isLimited, limit } from "@/lib/throttle";
import { revalidatePath } from "next/cache";

export type VerifyState = { error?: string; ok?: string };
const localeOf = (v: FormDataEntryValue | null): Locale => (hasLocale(String(v)) ? (String(v) as Locale) : "ar");

/** Only paths inside our own site and language are accepted as a place to return to. */
function safeNext(lang: Locale, value: FormDataEntryValue | null): string {
  const next = String(value ?? "");
  return next.startsWith(`/${lang}/`) && !next.startsWith("//") ? next : `/${lang}/dashboard`;
}

export async function verifyEmailAction(_: VerifyState, formData: FormData): Promise<VerifyState> {
  const lang = localeOf(formData.get("lang"));
  const g = growth(lang);
  const user = await getUser();
  if (!user) redirect(`/${lang}/login`);
  if (user.emailVerifiedAt) redirect(safeNext(lang, formData.get("next")));

  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  // 5 wrong codes per account and 20 per address in 15 minutes, or the 6 digits could be brute-forced.
  const userKey = `verify:user:${user.id}`;
  const ipKey = `verify:ip:${await clientIp()}`;
  if ((await isLimited(userKey, 5, 900)) || (await isLimited(ipKey, 20, 900))) return { error: g.verifyTooMany };
  if (!/^\d{6}$/.test(code) || !(await confirmCode(user.id, code))) {
    await hit(userKey, 900);
    await hit(ipKey, 900);
    await audit("verify_fail", { userId: user.id });
    return { error: g.verifyBad };
  }
  await clear(userKey);
  await audit("email_verified", { userId: user.id });
  redirect(safeNext(lang, formData.get("next")));
}

export async function resendCodeAction(_: VerifyState, formData: FormData): Promise<VerifyState> {
  const lang = localeOf(formData.get("lang"));
  const g = growth(lang);
  const user = await getUser();
  if (!user) redirect(`/${lang}/login`);
  if (user.emailVerifiedAt) return { ok: g.verifyAlready };
  // One code a minute, five an hour, so this cannot be used to spam someone's inbox.
  if (await isLimited(`verify:resend:min:${user.id}`, 1, 60)) return { error: g.verifyWait };
  if (await limit(`verify:resend:hour:${user.id}`, 5, 3600)) return { error: g.verifyTooMany };
  await hit(`verify:resend:min:${user.id}`, 60);
  const sent = await sendVerificationCode(user, lang);
  return sent ? { ok: g.verifyResent } : { error: g.verifyNoMail };
}

/** Admin: confirm a student's address by hand (for example when their mailbox cannot receive our email). */
export async function markVerifiedAction(formData: FormData) {
  const me = await getUser();
  if (!me || !isAdmin(me)) throw new Error("forbidden");
  const userId = String(formData.get("userId"));
  const lang = localeOf(formData.get("lang"));
  await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, userId));
  await audit("email_verified", { userId: me.id, detail: `manual ${userId}` });
  revalidatePath(`/${lang}/admin/students`);
}
