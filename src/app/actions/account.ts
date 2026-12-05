"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { account } from "@/lib/account-i18n";
import { getUser } from "@/lib/auth";
import { hasLocale, type Locale } from "@/lib/i18n";
import { clear, hit, isLimited } from "@/lib/throttle";
import { audit } from "@/lib/audit";
import { passwordProblem } from "@/lib/security";
import { sec } from "@/lib/security-i18n";
import { createSession } from "@/lib/session";

export type AccountState = { error?: string; ok?: string };

const localeOf = (v: FormDataEntryValue | null): Locale => (hasLocale(String(v)) ? (String(v) as Locale) : "ar");

export async function updateNameAction(_: AccountState, formData: FormData): Promise<AccountState> {
  const user = await getUser();
  if (!user) return { error: "login" };
  const lang = localeOf(formData.get("lang"));
  const a = account(lang);
  const name = z.string().trim().min(2).max(80).safeParse(formData.get("name"));
  if (!name.success) return { error: a.nameShort };
  await db.update(schema.users).set({ name: name.data }).where(eq(schema.users.id, user.id));
  revalidatePath(`/${lang}`, "layout");
  return { ok: a.nameSaved };
}

export async function changePasswordAction(_: AccountState, formData: FormData): Promise<AccountState> {
  const user = await getUser();
  if (!user) return { error: "login" };
  const lang = localeOf(formData.get("lang"));
  const a = account(lang);
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (next !== confirm) return { error: a.mismatch };
  const problem = passwordProblem(next, { email: user.email, name: user.name });
  if (problem) {
    const m = sec(lang);
    return { error: { short: m.pwShort, long: m.pwLong, common: m.pwCommon, personal: m.pwPersonal, simple: m.pwSimple }[problem] };
  }

  // Same guess limit as the login form, so a stolen session cannot be used to brute-force the password.
  const key = `login:email:${user.email}`;
  if (await isLimited(key, 5, 15 * 60)) return { error: a.tooMany };
  if (!(await bcrypt.compare(current, user.passwordHash))) {
    await hit(key, 15 * 60);
    return { error: a.wrongPassword };
  }
  await clear(key);
  // Raising the session version signs out every other device; this one gets a fresh session.
  const sessionVersion = user.sessionVersion + 1;
  await db
    .update(schema.users)
    .set({ passwordHash: await bcrypt.hash(next, 12), sessionVersion })
    .where(eq(schema.users.id, user.id));
  await createSession({ uid: user.id, role: user.role, sv: sessionVersion });
  await audit("password_changed", { userId: user.id });
  return { ok: sec(lang).pwChanged };
}
