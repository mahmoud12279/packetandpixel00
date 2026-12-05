import "server-only";
import type { Order } from "@/db/schema";
import { kashierEnabled } from "./config";
import { kashierSessionPaid } from "./kashier";
import { getOrder, markOrderPaid } from "./orders";

/** Re-check a still-open Kashier order directly with Kashier. Other providers push their result to us. */
export async function syncOrder(order: Order): Promise<Order> {
  if (order.provider !== "kashier" || order.status !== "pending") return order;
  if (!order.providerRef || !kashierEnabled()) return order;

  try {
    const result = await kashierSessionPaid(order.providerRef, order.amountCents);
    if (result.paid) await markOrderPaid(order.id, result.txnId);
  } catch (error) {
    console.error("Kashier sync failed", error);
  }
  return (await getOrder(order.id)) ?? order;
}
