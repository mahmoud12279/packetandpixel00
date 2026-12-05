"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { getDictionary, hasLocale, type Locale } from "@/lib/i18n";
import { createPending, createSession, destroySession, readSession } from "@/lib/session";
import { verifyTurnstile } from "@/lib/turnstile";
import { growth } from "@/lib/growth-i18n";
import { audit } from "@/lib/audit";
import { needsVerification, sendVerificationCode } from "@/lib/email-verify";
import { passwordProblem } from "@/lib/security";
import { sec } from "@/lib/security-i18n";
import { ensurePublicId } from "@/lib/student-id";
import { account } from "@/lib/account-i18n";
import { clear, clientIp, hit, isLimited, limit } from "@/lib/throttle";

const LOGIN_WINDOW = 15 * 60;

export type AuthState = {
  error?: string;
  fields?: Partial<Record<"name" | "email" | "password", string>>;
};

function localeOf(value: FormDataEntryValue | null): Locale {
  const v = String(value ?? "");
  return hasLocale(v) ? v : "ar";
}

/** Only allow redirects to paths inside the same site and language. */
function safeNext(lang: Locale, value: FormDataEntryValue | null): string {
  const next = String(value ?? "");
  if (next.startsWith(`/${lang}/`) && !next.startsWith("//")) return next;
  return `/${lang}/dashboard`;
}

export async function registerAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const lang = localeOf(formData.get("lang"));
  const t = getDictionary(lang).auth;

  const parsed = z
    .object({
      name: z.string().trim().min(2, t.nameShort).max(80, t.nameShort),
      email: z.string().trim().toLowerCase().email(t.emailInvalid).max(160),
      password: z.string().min(8, t.passwordShort).max(200),
    })
    .safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
    });

  if (!parsed.success) {
    const fields: AuthState["fields"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as "name" | "email" | "password";
      fields[key] ??= issue.message;
    }
    return { error: t.fixErrors, fields };
  }

  const { name, email, password } = parsed.data;
  // Hidden "website" field: people never fill it, bots usually do.
  if (String(formData.get("website") ?? "")) return { error: t.fixErrors };
  if (!(await verifyTurnstile(formData.get("cf-turnstile-response")))) return { error: growth(lang).captchaFail };
  if (await limit(`register:ip:${await clientIp()}`, 8, 60 * 60)) return { error: sec(lang).blocked };
  const problem = passwordProblem(password, { email, name });
  if (problem) {
    const m = sec(lang);
    const msg = { short: m.pwShort, long: m.pwLong, common: m.pwCommon, personal: m.pwPersonal, simple: m.pwSimple }[problem];
    return { error: t.fixErrors, fields: { password: msg } };
  }
  const [existing] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);
  if (existing) return { error: t.emailTaken, fields: { email: t.emailTaken } };

  // The very first account becomes the admin so the owner can sign in and set things up.
  const [anyone] = await db.select({ id: schema.users.id }).from(schema.users).limit(1);
  const role = anyone ? "student" : "admin";

  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await db
    .insert(schema.users)
    .values({ name, email, passwordHash, role })
    .returning({ id: schema.users.id, role: schema.users.role });

  await ensurePublicId(user.id);
  await createSession({ uid: user.id, role: user.role, sv: 0 });
  await audit("register", { userId: user.id });
  const next = safeNext(lang, formData.get("next"));
  // With email set up, new students confirm their address first (admins are exempt).
  if (needsVerification({ role: user.role, emailVerifiedAt: null })) {
    await sendVerificationCode({ id: user.id, email }, lang);
    redirect(`/${lang}/verify-email?next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}

export async function loginAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const lang = localeOf(formData.get("lang"));
  const t = getDictionary(lang).auth;

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: t.invalid };
  if (String(formData.get("website") ?? "")) return { error: t.invalid };
  if (!(await verifyTurnstile(formData.get("cf-turnstile-response")))) return { error: growth(lang).captchaFail };

  // Stop password guessing: 5 misses per email and 30 per address in 15 minutes.
  const emailKey = `login:email:${email}`;
  const ipKey = `login:ip:${await clientIp()}`;
  if ((await isLimited(emailKey, 5, LOGIN_WINDOW)) || (await isLimited(ipKey, 30, LOGIN_WINDOW))) {
    await audit("login_locked", { detail: email });
    return { error: account(lang).tooMany };
  }

  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  // Compare against a dummy hash when the user is missing so timing does not reveal which emails exist.
  const hash =
    user?.passwordHash ??
    "$2b$12$CwTycUXWue0Thq9StjUM0uJ8eL1m3pG7QzYB6Zr7b0h1m3h8yQ8hW";
  const ok = await bcrypt.compare(password, hash);
  if (!user || !ok) {
    await hit(emailKey, LOGIN_WINDOW);
    await hit(ipKey, LOGIN_WINDOW);
    await audit("login_fail", { userId: user?.id, detail: email });
    return { error: t.invalid };
  }
  await clear(emailKey);

  const next = safeNext(lang, formData.get("next"));
  if (user.totpSecret) {
    await createPending({ uid: user.id, next, lang });
    redirect(`/${lang}/login/2fa`);
  }
  await createSession({ uid: user.id, role: user.role, sv: user.sessionVersion });
  await audit("login_ok", { userId: user.id });
  redirect(safeNext(lang, formData.get("next")));
}

export async function logoutAction(formData: FormData) {
  const lang = localeOf(formData.get("lang"));
  const session = await readSession();
  await destroySession();
  if (session) await audit("logout", { userId: session.uid });
  redirect(`/${lang}`);
}
