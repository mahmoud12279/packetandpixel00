"use server";

import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { getUser, isAdmin } from "@/lib/auth";
import { hasLocale, type Locale } from "@/lib/i18n";
import { normalizeCode, quotePromo } from "@/lib/promo";
import { promoText } from "@/lib/promo-i18n";
import { clientIp, hit, isLimited } from "@/lib/throttle";

export type PromoFormState = { error?: string; created?: string };
export type PreviewState = {
  ok: boolean;
  message?: string;
  code?: string;
  discountCents?: number;
  finalCents?: number;
};

const localeOf = (v: FormDataEntryValue | null): Locale => (hasLocale(String(v)) ? (String(v) as Locale) : "ar");

async function assertAdmin() {
  const user = await getUser();
  if (!isAdmin(user)) throw new Error("forbidden");
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const randomCode = () => [...randomBytes(8)].map((b) => CODE_ALPHABET[b % 32]).join("");

const optionalInt = (min: number) =>
  z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().int().min(min).max(1_000_000).optional());

export async function createPromoAction(_: PromoFormState, formData: FormData): Promise<PromoFormState> {
  await assertAdmin();
  const lang = localeOf(formData.get("lang"));
  const p = promoText(lang);

  const code = normalizeCode(String(formData.get("code") ?? "")) || randomCode();
  if (!/^[A-Z0-9-]{3,24}$/.test(code)) return { error: p.badCode };

  const kind = formData.get("kind") === "fixed" ? "fixed" : "percent";
  const raw = Number(formData.get("value"));
  const value = kind === "percent" ? raw : Math.round(raw * 100);
  if (!Number.isFinite(raw) || value < 1 || (kind === "percent" && (!Number.isInteger(raw) || raw > 100))) {
    return { error: p.badValue };
  }

  const nums = z
    .object({ maxUses: optionalInt(1), perUser: optionalInt(1) })
    .safeParse({ maxUses: formData.get("maxUses"), perUser: formData.get("perUser") });
  const dateRaw = String(formData.get("expires") ?? "");
  const expiresAt = dateRaw ? new Date(`${dateRaw}T23:59:59+02:00`) : null;
  if (!nums.success || (expiresAt && Number.isNaN(expiresAt.getTime()))) return { error: p.badNumber };

  const courseId = String(formData.get("courseId") ?? "") || null;
  if (courseId) {
    const [c] = await db.select({ id: schema.courses.id }).from(schema.courses).where(eq(schema.courses.id, courseId)).limit(1);
    if (!c) return { error: p.badNumber };
  }

  const [clash] = await db.select({ id: schema.promoCodes.id }).from(schema.promoCodes).where(eq(schema.promoCodes.code, code)).limit(1);
  if (clash) return { error: p.taken };

  await db.insert(schema.promoCodes).values({
    code,
    kind,
    value,
    maxUses: nums.data.maxUses ?? null,
    perUserLimit: nums.data.perUser ?? 1,
    expiresAt,
    courseId,
  });
  revalidatePath(`/${lang}/admin/promos`);
  return { created: code };
}

export async function togglePromoAction(formData: FormData) {
  await assertAdmin();
  const lang = localeOf(formData.get("lang"));
  const id = String(formData.get("id"));
  const [promo] = await db.select().from(schema.promoCodes).where(eq(schema.promoCodes.id, id)).limit(1);
  if (!promo) return;
  await db.update(schema.promoCodes).set({ active: !promo.active }).where(eq(schema.promoCodes.id, id));
  revalidatePath(`/${lang}/admin/promos`);
}

export async function deletePromoAction(formData: FormData) {
  await assertAdmin();
  const lang = localeOf(formData.get("lang"));
  await db.delete(schema.promoCodes).where(eq(schema.promoCodes.id, String(formData.get("id"))));
  revalidatePath(`/${lang}/admin/promos`);
}

/** Student-side preview shown on the checkout page. The real check runs again when the order is created. */
export async function previewPromoAction(courseId: string, code: string, lang: string): Promise<PreviewState> {
  const l: Locale = hasLocale(lang) ? lang : "ar";
  const p = promoText(l);
  const user = await getUser();
  if (!user) return { ok: false, message: p.errors.invalid };

  const [course] = await db
    .select({ id: schema.courses.id, priceCents: schema.courses.priceCents })
    .from(schema.courses)
    .where(eq(schema.courses.id, courseId))
    .limit(1);
  if (!course) return { ok: false, message: p.errors.invalid };

  const key = `promo:${user.id}`;
  if (await isLimited(key, 10, 15 * 60)) return { ok: false, message: p.errors.toomany };
  const quote = await quotePromo(db, { userId: user.id, course, code });
  if (!quote.ok) {
    await hit(key, 15 * 60);
    await hit(`promo:ip:${await clientIp()}`, 15 * 60);
    return { ok: false, message: p.errors[quote.reason] };
  }
  return { ok: true, code: quote.promo.code, discountCents: quote.discountCents, finalCents: quote.finalCents, message: p.applied(quote.promo.code) };
}
