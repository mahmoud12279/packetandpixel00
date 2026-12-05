"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { getUser, isAdmin } from "@/lib/auth";
import { hasLocale } from "@/lib/i18n";
import { notifyOrder } from "@/lib/order-mail";
import { audit } from "@/lib/audit";
import { markOrderPaid } from "@/lib/payments/orders";

/** Admin decision on an order: approve (marks paid and enrolls the student) or reject. */
export async function reviewOrderAction(formData: FormData) {
  const admin = await getUser();
  if (!isAdmin(admin)) throw new Error("forbidden");

  const lang = String(formData.get("lang"));
  const orderId = String(formData.get("orderId"));
  const decision = formData.get("decision") === "approve" ? "approve" : "reject";

  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId)).limit(1);
  if (!order || order.status === "paid") return;

  await audit("order_review", { userId: admin?.id, detail: `${decision} ${order.id}` });
  if (decision === "approve") await markOrderPaid(order.id, null);
  else {
    await db.update(schema.orders).set({ status: "rejected" }).where(eq(schema.orders.id, order.id));
    void notifyOrder(order.id, "rejected");
  }

  if (hasLocale(lang)) revalidatePath(`/${lang}/admin/orders`);
}
