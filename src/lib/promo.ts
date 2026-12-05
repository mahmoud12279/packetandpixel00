import "server-only";
import { and, eq, gt, inArray, or, count } from "drizzle-orm";
import { db, schema } from "@/db";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Exec = typeof db | Tx;
export type Promo = typeof schema.promoCodes.$inferSelect;

export type Quote =
  | { ok: true; promo: Promo; discountCents: number; finalCents: number }
  | { ok: false; reason: "empty" | "invalid" | "expired" | "wrong_course" | "used_up" | "user_limit" };

/** A pending (unpaid) order only holds a use for an hour, so abandoned checkouts do not burn codes. */
const HOLD_MS = 60 * 60 * 1000;
/** Smallest amount the payment gateways will take. */
const MIN_CHARGE = 100;

/** Orders newer than this still hold a use of their code. */
export const holdCutoff = () => new Date(Date.now() - HOLD_MS);
export const isPast = (d: Date) => d.getTime() < Date.now();

export const normalizeCode = (raw: string) => raw.trim().toUpperCase().replace(/\s+/g, "");

async function uses(q: typeof db, promoId: string, userId?: string) {
  const counted = or(
    inArray(schema.orders.status, ["awaiting_review", "paid"]),
    and(eq(schema.orders.status, "pending"), gt(schema.orders.createdAt, holdCutoff())),
  );
  const where = userId
    ? and(eq(schema.orders.promoCodeId, promoId), eq(schema.orders.userId, userId), counted)
    : and(eq(schema.orders.promoCodeId, promoId), counted);
  const [row] = await q.select({ c: count() }).from(schema.orders).where(where);
  return row?.c ?? 0;
}

/** Checks a promo code for one student and one course and works out the price. Never trusts the browser. */
export async function quotePromo(
  exec: Exec,
  input: { userId: string; course: { id: string; priceCents: number }; code: string },
): Promise<Quote> {
  const q = exec as typeof db;
  const code = normalizeCode(input.code);
  if (!code) return { ok: false, reason: "empty" };

  const [promo] = await q.select().from(schema.promoCodes).where(eq(schema.promoCodes.code, code)).limit(1);
  if (!promo || !promo.active) return { ok: false, reason: "invalid" };
  if (promo.expiresAt && isPast(promo.expiresAt)) return { ok: false, reason: "expired" };
  if (promo.courseId && promo.courseId !== input.course.id) return { ok: false, reason: "wrong_course" };
  if (promo.maxUses !== null && (await uses(q, promo.id)) >= promo.maxUses) return { ok: false, reason: "used_up" };
  if ((await uses(q, promo.id, input.userId)) >= promo.perUserLimit) return { ok: false, reason: "user_limit" };

  const price = input.course.priceCents;
  let discount = promo.kind === "percent" ? Math.floor((price * promo.value) / 100) : promo.value;
  discount = Math.min(discount, price);
  let final = price - discount;
  // The gateways reject tiny charges: round those up to the minimum, unless the code makes it fully free.
  if (final > 0 && final < MIN_CHARGE) final = Math.min(MIN_CHARGE, price);
  return { ok: true, promo, discountCents: price - final, finalCents: final };
}
