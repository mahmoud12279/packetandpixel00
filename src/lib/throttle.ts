import "server-only";
import { eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db, schema } from "@/db";

const now = () => Math.floor(Date.now() / 1000);

/**
 * Client address used for rate limits and the audit log.
 * x-forwarded-for can be forged by the visitor, so it is only read when TRUST_PROXY=true
 * (your own Nginx/Cloudflare sets it). Then the LAST entry is used: that is the one your proxy appended.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  if (process.env.TRUST_PROXY === "true") {
    const cf = h.get("cf-connecting-ip");
    if (cf) return cf.slice(0, 64);
    const parts = (h.get("x-forwarded-for") ?? "").split(",").map((p) => p.trim()).filter(Boolean);
    const last = parts[parts.length - 1] ?? h.get("x-real-ip");
    if (last) return last.slice(0, 64);
  }
  return "direct";
}

/** True when `key` has already used up its attempts inside the current window. */
export async function isLimited(key: string, max: number, windowSec: number) {
  const [row] = await db.select().from(schema.throttle).where(eq(schema.throttle.key, key)).limit(1);
  if (!row) return false;
  if (now() - row.windowStart >= windowSec) return false;
  return row.count >= max;
}

/** Count one attempt against `key` in a single statement, so parallel requests cannot undercount. */
export async function hit(key: string, windowSec: number) {
  const t = now();
  await db
    .insert(schema.throttle)
    .values({ key, count: 1, windowStart: t })
    .onConflictDoUpdate({
      target: schema.throttle.key,
      set: {
        count: sql`CASE WHEN ${t} - ${schema.throttle.windowStart} >= ${windowSec} THEN 1 ELSE ${schema.throttle.count} + 1 END`,
        windowStart: sql`CASE WHEN ${t} - ${schema.throttle.windowStart} >= ${windowSec} THEN ${t} ELSE ${schema.throttle.windowStart} END`,
      },
    });
}

export async function clear(key: string) {
  await db.delete(schema.throttle).where(eq(schema.throttle.key, key));
}

/** Check and count in one go. Returns true when the caller must be refused. */
export async function limit(key: string, max: number, windowSec: number) {
  if (await isLimited(key, max, windowSec)) return true;
  await hit(key, windowSec);
  return false;
}
