import { NextResponse } from "next/server";
import { verifyPaymobHmac } from "@/lib/payments/paymob";
import { getOrder, markOrderFailed, markOrderPaid } from "@/lib/payments/orders";

/** Paymob "transaction processed" callback. Nothing is trusted until the HMAC checks out. */
export async function POST(request: Request) {
  const hmac = new URL(request.url).searchParams.get("hmac");
  const body = (await request.json().catch(() => null)) as {
    type?: string;
    obj?: Record<string, unknown> & {
      order?: { merchant_order_id?: string };
      id?: number | string;
    };
  } | null;
  const obj = body?.obj;

  if (body?.type !== "TRANSACTION" || !obj) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (!verifyPaymobHmac(obj, hmac)) {
    return NextResponse.json({ error: "bad_signature" }, { status: 401 });
  }

  const order = await getOrder(String(obj.order?.merchant_order_id ?? ""));
  // Acknowledge unknown orders so Paymob stops retrying; there is nothing for us to update.
  if (!order || order.provider !== "paymob") return NextResponse.json({ ok: true });

  if (obj.amount_cents !== order.amountCents || obj.currency !== "EGP") {
    console.error("Paymob amount mismatch", { order: order.id, got: obj.amount_cents });
    return NextResponse.json({ error: "amount_mismatch" }, { status: 422 });
  }

  if (obj.pending === true || obj.is_refunded === true || obj.is_voided === true) {
    return NextResponse.json({ ok: true });
  }

  if (obj.success === true) await markOrderPaid(order.id, String(obj.id));
  else await markOrderFailed(order.id);

  return NextResponse.json({ ok: true });
}
