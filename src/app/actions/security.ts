"use server";

import bcrypt from "bcryptjs";
import { and, eq, isNull, sql } from "drizzle-orm";
import QRCode from "qrcode";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { getUser } from "@/lib/auth";
import { hasLocale, type Locale } from "@/lib/i18n";
import { sec } from "@/lib/security-i18n";
import { clearPending, createSession, destroySession, readPending } from "@/lib/session";
import { clear, clientIp, hit, isLimited } from "@/lib/throttle";
import { hashRecovery, newRecoveryCodes, newSecret, open, otpauthUrl, seal, verifyTotp } from "@/lib/totp";

export type SecState = {
  error?: string;
  ok?: string;
  /** Set while the student is enrolling: the QR image and manual key. */
  setup?: { qr: string; key: string; sealed: string };
  /** Shown once after turning 2FA on or renewing codes. */
  codes?: string[];
};

const localeOf = (v: FormDataEntryValue | null): Locale => (hasLocale(String(v)) ? (String(v) as Locale) : "ar");
const WINDOW = 15 * 60;

async function storeCodes(userId: string) {
  const codes = newRecoveryCodes();
  await db.delete(schema.recoveryCodes).where(eq(schema.recoveryCodes.userId, userId));
  await db.insert(schema.recoveryCodes).values(codes.map((c) => ({ userId, codeHash: hashRecovery(c) })));
  return codes;
}

/** A TOTP code can be used once: remember the step so a shoulder-surfed code cannot be replayed. */
async function takeStep(userId: string, step: number) {
  const key = `totp:used:${userId}:${step}`;
  if (await isLimited(key, 1, 120)) return false;
  await hit(key, 120);
  return true;
}

/** Step 1 of enrolment: make a secret and a QR code. Nothing is saved until a code is confirmed. */
export async function beginTwoFactorAction(_: SecState, formData: FormData): Promise<SecState> {
  const user = await getUser();
  if (!user) return { error: "login" };
  const lang = localeOf(formData.get("lang"));
  if (user.totpSecret) return { error: sec(lang).on };
  const secret = newSecret();
  const qr = await QRCode.toDataURL(otpauthUrl(secret, user.email), { margin: 1, width: 220 });
  // The secret rides along sealed (encrypted + authenticated) so no draft needs storing server-side.
  return { setup: { qr, key: secret, sealed: seal(`${user.id}:${secret}`) } };
}

/** Step 2: the student typed a code from the app, which proves the app is set up correctly. */
export async function confirmTwoFactorAction(_: SecState, formData: FormData): Promise<SecState> {
  const user = await getUser();
  if (!user) return { error: "login" };
  const lang = localeOf(formData.get("lang"));
  const m = sec(lang);
  const plain = open(String(formData.get("sealed") ?? ""));
  const [uid, secret] = plain?.split(":") ?? [];
  if (uid !== user.id || !secret) return { error: m.badCode };

  const key = `2fa:setup:${user.id}`;
  if (await isLimited(key, 8, WINDOW)) return { error: m.blocked };
  const step = verifyTotp(secret, String(formData.get("code") ?? ""));
  if (step === null) {
    await hit(key, WINDOW);
    // Keep the QR on screen so the person can try again.
    const qr = await QRCode.toDataURL(otpauthUrl(secret, user.email), { margin: 1, width: 220 });
    return { error: m.badCode, setup: { qr, key: secret, sealed: String(formData.get("sealed")) } };
  }
  await clear(key);
  await db.update(schema.users).set({ totpSecret: seal(secret) }).where(eq(schema.users.id, user.id));
  await audit("2fa_on", { userId: user.id });
  return { ok: m.on, codes: await storeCodes(user.id) };
}

export async function regenerateCodesAction(_: SecState, formData: FormData): Promise<SecState> {
  const user = await getUser();
  if (!user?.totpSecret) return { error: "login" };
  const lang = localeOf(formData.get("lang"));
  const m = sec(lang);
  if (!(await passwordOk(user.id, user.email, user.passwordHash, String(formData.get("password") ?? "")))) {
    return { error: m.badPassword };
  }
  await audit("recovery_regen", { userId: user.id });
  return { codes: await storeCodes(user.id) };
}

async function passwordOk(userId: string, email: string, hash: string, password: string) {
  const key = `login:email:${email}`;
  if (await isLimited(key, 5, WINDOW)) return false;
  if (!(await bcrypt.compare(password, hash))) {
    await hit(key, WINDOW);
    return false;
  }
  await clear(key);
  return true;
}

export async function disableTwoFactorAction(_: SecState, formData: FormData): Promise<SecState> {
  const user = await getUser();
  if (!user?.totpSecret) return { error: "login" };
  const m = sec(localeOf(formData.get("lang")));
  if (!(await passwordOk(user.id, user.email, user.passwordHash, String(formData.get("password") ?? "")))) {
    return { error: m.badPassword };
  }
  await db.update(schema.users).set({ totpSecret: null }).where(eq(schema.users.id, user.id));
  await db.delete(schema.recoveryCodes).where(eq(schema.recoveryCodes.userId, user.id));
  await audit("2fa_off", { userId: user.id });
  return { ok: m.off };
}

/** Ends every session of the signed-in user, on every device. */
export async function signOutEverywhereAction(formData: FormData) {
  const user = await getUser();
  const lang = localeOf(formData.get("lang"));
  if (!user) redirect(`/${lang}/login`);
  await db
    .update(schema.users)
    .set({ sessionVersion: sql`${schema.users.sessionVersion} + 1` })
    .where(eq(schema.users.id, user.id));
  await audit("sessions_revoked", { userId: user.id });
  await destroySession();
  redirect(`/${lang}/login`);
}

/** Login step 2: a code from the app, or a recovery code. */
export async function verifyLoginAction(_: SecState, formData: FormData): Promise<SecState> {
  const lang = localeOf(formData.get("lang"));
  const m = sec(lang);
  const pending = await readPending();
  if (!pending) return { error: m.expired };

  const ip = await clientIp();
  const userKey = `2fa:user:${pending.uid}`;
  const ipKey = `2fa:ip:${ip}`;
  if ((await isLimited(userKey, 5, WINDOW)) || (await isLimited(ipKey, 30, WINDOW))) {
    await audit("login_locked", { userId: pending.uid, detail: "2fa" });
    return { error: m.blocked };
  }

  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, pending.uid)).limit(1);
  const secret = user?.totpSecret ? open(user.totpSecret) : null;
  if (!user || !secret) return { error: m.expired };

  const input = z.string().trim().max(32).parse(String(formData.get("code") ?? ""));
  let good = false;
  let usedRecovery = false;

  const step = verifyTotp(secret, input);
  if (step !== null) good = await takeStep(user.id, step);
  if (!good && input.replace(/[\s-]/g, "").length >= 8) {
    // One-time recovery code: claim it atomically so it cannot be used twice.
    const claimed = await db
      .update(schema.recoveryCodes)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(schema.recoveryCodes.userId, user.id),
          eq(schema.recoveryCodes.codeHash, hashRecovery(input)),
          isNull(schema.recoveryCodes.usedAt),
        ),
      )
      .returning({ id: schema.recoveryCodes.id });
    good = claimed.length > 0;
    usedRecovery = good;
  }

  if (!good) {
    await hit(userKey, WINDOW);
    await hit(ipKey, WINDOW);
    await audit("2fa_fail", { userId: user.id });
    return { error: m.badCode };
  }

  await clear(userKey);
  await clearPending();
  await createSession({ uid: user.id, role: user.role, sv: user.sessionVersion });
  await audit(usedRecovery ? "2fa_recovery" : "2fa_ok", { userId: user.id });
  await audit("login_ok", { userId: user.id });
  const next = pending.next.startsWith(`/${pending.lang}/`) && !pending.next.startsWith("//") ? pending.next : `/${lang}/dashboard`;
  redirect(next);
}

