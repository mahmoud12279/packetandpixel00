import "server-only";
import { siteUrl } from "./config";

/**
 * Kashier hosted checkout ("payment sessions").
 * Docs: https://developers.kashier.io/docs/accept-payments/payment-sessions
 *
 * We do not trust a webhook body on its own. Whenever Kashier calls us, or the student returns,
 * we ask Kashier's API for the session's payment and only then mark the order paid.
 */

const base = () =>
  process.env.KASHIER_MODE === "live" ? "https://api.kashier.io" : "https://test-api.kashier.io";

const headers = () => ({
  Authorization: process.env.KASHIER_SECRET_KEY ?? "",
  "api-key": process.env.KASHIER_API_KEY ?? "",
  "Content-Type": "application/json",
});

export async function createKashierCheckout(input: {
  orderId: string;
  amountCents: number;
  email: string;
  userId: string;
  lang: string;
}): Promise<{ ref: string; url: string }> {
  const res = await fetch(`${base()}/v3/payment/sessions`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      merchantId: process.env.KASHIER_MERCHANT_ID,
      amount: (input.amountCents / 100).toFixed(2),
      currency: "EGP",
      order: input.orderId,
      allowedMethods: process.env.KASHIER_METHODS ?? "card,wallet",
      merchantRedirect: `${siteUrl()}/${input.lang}/orders/${input.orderId}`,
      serverWebhook: `${siteUrl()}/api/payments/kashier`,
      customer: { email: input.email, reference: input.userId },
      display: input.lang === "ar" ? "ar" : "en",
      type: "one-time",
      paymentType: "credit",
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    throw new Error(`Kashier session failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
  }
  const json = (await res.json()) as Record<string, unknown>;
  const data = ((json.response as Record<string, unknown> | undefined) ?? json) as Record<
    string,
    unknown
  >;
  const url = typeof data.sessionUrl === "string" ? data.sessionUrl : "";
  const ref = String(data._id ?? data.sessionId ?? data.id ?? "");
  if (!url || !ref) throw new Error("Kashier response had no sessionUrl or session id");
  return { ref, url };
}

const PAID_WORDS = new Set(["PAID", "SUCCESS", "SUCCESSFUL", "SUCCEEDED", "APPROVED", "CAPTURED"]);

/**
 * Ask Kashier whether this session has been paid. Returns false on anything we cannot positively
 * read as paid, so an unexpected response leaves the order open for an admin to review.
 */
export async function kashierSessionPaid(
  sessionId: string,
  expectedCents: number,
): Promise<{ paid: boolean; txnId: string | null }> {
  const res = await fetch(`${base()}/v3/payment/sessions/${encodeURIComponent(sessionId)}/payment`, {
    headers: headers(),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) return { paid: false, txnId: null };

  const json = (await res.json()) as Record<string, unknown>;
  const data = ((json.response as Record<string, unknown> | undefined) ?? json) as Record<
    string,
    unknown
  >;

  const status = String(data.status ?? data.paymentStatus ?? "").toUpperCase();
  if (!PAID_WORDS.has(status)) return { paid: false, txnId: null };

  const amount = Number(data.amount ?? data.paidAmount);
  if (Number.isFinite(amount) && Math.round(amount * 100) !== expectedCents) {
    return { paid: false, txnId: null };
  }
  const txnId = data.transactionId ?? data.paymentId ?? data._id ?? data.id;
  return { paid: true, txnId: txnId ? String(txnId) : sessionId };
}
