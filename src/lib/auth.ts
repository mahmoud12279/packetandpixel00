import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { db, schema } from "@/db";
import type { Locale } from "./i18n";
import { readSession } from "./session";
import { ensurePublicId } from "./student-id";

/** Current user from the database (never trust the role stored in the cookie alone). */
export const getUser = cache(async () => {
  const session = await readSession();
  if (!session) return null;
  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, session.uid))
    .limit(1);
  if (!user) return null;
  // Password change / "sign out everywhere" raises the version, which kills every older session.
  if (user.sessionVersion !== session.sv) return null;
  // Accounts created before student IDs existed get theirs the first time they sign in.
  return user.publicId ? user : { ...user, publicId: await ensurePublicId(user.id) };
});

export async function requireUser(lang: Locale, next?: string) {
  const user = await getUser();
  if (!user) {
    const qs = next ? `?next=${encodeURIComponent(next)}` : "";
    redirect(`/${lang}/login${qs}`);
  }
  return user;
}

export async function requireAdmin(lang: Locale) {
  const user = await requireUser(lang);
  if (user.role !== "admin") notFound();
  // Optional hard rule for production: admins must switch on 2FA before they can use the panel.
  if (process.env.REQUIRE_ADMIN_2FA === "true" && !user.totpSecret) {
    redirect(`/${lang}/account?need2fa=1`);
  }
  return user;
}

/** True for an admin who is allowed to use admin powers (2FA enforced when REQUIRE_ADMIN_2FA=true). */
export function isAdmin(user: { role: string; totpSecret: string | null } | null | undefined): boolean {
  if (user?.role !== "admin") return false;
  return process.env.REQUIRE_ADMIN_2FA !== "true" || !!user.totpSecret;
}
