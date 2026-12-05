import { and, eq, inArray, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { syncOrder } from "@/lib/payments/sync";

/** Collect every string in the payload so we can find our order whatever shape Kashier sends. */
function strings(value: unknown, depth = 0, out = new Set<string>()): Set<string> {
  if (depth > 4 || out.size > 50) return out;
  if (typeof value === "string") out.add(value);
  else if (Array.isArray(value)) value.forEach((v) => strings(v, depth + 1, out));
  else if (value && typeof value === "object")
    Object.values(value).forEach((v) => strings(v, depth + 1, out));
  return out;
}

/**
 * Kashier webhook. The body is only used to find which order it is about; the payment itself is
 * confirmed by asking Kashier's API, so a forged request cannot mark anything paid.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const candidates = [...strings(body)];
  if (candidates.length === 0) return NextResponse.json({ ok: true });

  const open = await db
    .select()
    .from(schema.orders)
    .where(
      and(
        eq(schema.orders.provider, "kashier"),
        eq(schema.orders.status, "pending"),
        or(
          inArray(schema.orders.id, candidates),
          inArray(schema.orders.providerRef, candidates),
        ),
      ),
    )
    .limit(5);

  for (const order of open) await syncOrder(order);
  return NextResponse.json({ ok: true });
}
