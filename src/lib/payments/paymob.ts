import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { siteUrl } from "./config";

/**
 * Paymob (Accept) Intention API, Egypt.
 * Docs: https://developers.paymob.com/paymob-docs/developers/intention-apis/create-intention
 *
 * Flow: create an "intention" on the server, redirect the student to the hosted checkout,
 * then Paymob POSTs the result to our notification URL, signed with HMAC-SHA512.
 */

const API = "https://accept.paymob.com";
const CHECKOUT = "https://eg.checkout.paymob.com";

export async function createPaymobCheckout(input: {
  orderId: string;
  amountCents: number;
  title: string;
  name: string;
  email: string;
  phone: string;
  lang: string;
}): Promise<{ ref: string; url: string }> {
  const integrationIds = (process.env.PAYMOB_INTEGRATION_IDS ?? "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);

  const [first, ...rest] = input.name.trim().split(/\s+/);
  const title = input.title.slice(0, 50);

  const res = await fetch(`${API}/v1/intention/`, {
    method: "POST",
    headers: {
      Authorization: `Token ${process.env.PAYMOB_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amountCents,
      currency: "EGP",
      payment_methods: integrationIds,
      items: [{ name: title, amount: input.amountCents, description: title, quantity: 1 }],
      billing_data: {
        first_name: first || "NA",
        last_name: rest.join(" ") || "NA",
        email: input.email,
        phone_number: input.phone,
        apartment: "NA",
        floor: "NA",
        street: "NA",
        building: "NA",
        city: "NA",
        state: "NA",
        country: "EG",
      },
      // Comes back to us as order.merchant_order_id in the callback.
      special_reference: input.orderId,
      notification_url: `${siteUrl()}/api/payments/paymob`,
      redirection_url: `${siteUrl()}/${input.lang}/orders/${input.orderId}`,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    throw new Error(`Paymob intention failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
  }
  const data = (await res.json()) as { id?: string; client_secret?: string };
  if (!data.client_secret) throw new Error("Paymob response had no client_secret");

  const url = `${CHECKOUT}/?publicKey=${encodeURIComponent(
    process.env.PAYMOB_PUBLIC_KEY ?? "",
  )}&clientSecret=${encodeURIComponent(data.client_secret)}`;
  return { ref: String(data.id ?? ""), url };
}

/** Field order for the "transaction processed" callback, from Paymob's HMAC documentation. */
const HMAC_FIELDS = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order.id",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
] as const;

function read(obj: unknown, path: string): string {
  let cur: unknown = obj;
  for (const key of path.split(".")) {
    if (cur === null || typeof cur !== "object") return "";
    cur = (cur as Record<string, unknown>)[key];
  }
  // Booleans must be the lowercase words "true" / "false"; missing values count as empty.
  return cur === undefined || cur === null ? "" : String(cur);
}

export function paymobHmac(obj: unknown, secret: string): string {
  const joined = HMAC_FIELDS.map((f) => read(obj, f)).join("");
  return createHmac("sha512", secret).update(joined).digest("hex");
}

export function verifyPaymobHmac(obj: unknown, received: string | null): boolean {
  const secret = process.env.PAYMOB_HMAC_SECRET;
  if (!secret || !received) return false;
  const expected = Buffer.from(paymobHmac(obj, secret), "hex");
  let given: Buffer;
  try {
    given = Buffer.from(received, "hex");
  } catch {
    return false;
  }
  return expected.length === given.length && timingSafeEqual(expected, given);
}
