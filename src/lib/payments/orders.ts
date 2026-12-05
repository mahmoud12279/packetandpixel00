import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { notifyOrder } from "@/lib/order-mail";

const { orders, enrollments } = schema;

/**
 * Mark an order paid and enroll the student, atomically. Safe to call more than once:
 * a second call for an already paid order changes nothing, so repeated callbacks are harmless.
 */
export async function markOrderPaid(orderId: string, txnId: string | null) {
  let changed = false;
  const result = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (!order || order.status === "paid") return order ?? null;
    changed = true;

    await tx
      .update(orders)
      .set({ status: "paid", paidAt: new Date(), providerTxnId: txnId ?? order.providerTxnId })
      .where(eq(orders.id, orderId));
    await tx
      .insert(enrollments)
      .values({ userId: order.userId, courseId: order.courseId })
      .onConflictDoNothing();
    return { ...order, status: "paid" as const };
  });
  // Only the call that actually flipped the order sends the email, so repeated callbacks stay silent.
  if (changed) void notifyOrder(orderId, "paid");
  return result;
}

/** Only a still-open order can fail. A paid order never goes backwards because of a late callback. */
export async function markOrderFailed(orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order || order.status !== "pending") return;
  await db.update(orders).set({ status: "failed" }).where(eq(orders.id, orderId));
}

export async function getOrder(orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  return order ?? null;
}
