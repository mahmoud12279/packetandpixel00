"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { needsVerification } from "@/lib/email-verify";
import { isEnrolled } from "@/lib/courses";
import { hasLocale, pick } from "@/lib/i18n";
import { enabledProviders, isEgyptianMobile, type Provider } from "@/lib/payments/config";
import { createKashierCheckout } from "@/lib/payments/kashier";
import { markOrderFailed, markOrderPaid } from "@/lib/payments/orders";
import { quotePromo } from "@/lib/promo";
import { hit, isLimited } from "@/lib/throttle";
import { createPaymobCheckout } from "@/lib/payments/paymob";

const { courses, orders } = schema;

export async function startCheckoutAction(formData: FormData) {
  const lang = String(formData.get("lang"));
  if (!hasLocale(lang)) return;
  const courseId = String(formData.get("courseId"));
  const provider = String(formData.get("provider")) as Provider;
  const phone = String(formData.get("phone") ?? "").replace(/[\s-]/g, "");

  const user = await getUser();
  if (!user) redirect(`/${lang}/login`);
  const [course] = await db
    .select()
    .from(courses)
    .where(and(eq(courses.id, courseId), eq(courses.published, true)))
    .limit(1);
  if (!course) redirect(`/${lang}/courses`);

  const page = `/${lang}/checkout/${course.slug}`;
  // Buying needs a confirmed address, so receipts and course emails reach a real inbox.
  if (needsVerification(user)) redirect(`/${lang}/verify-email?next=${encodeURIComponent(page)}`);
  // The price always comes from the database, never from the form.
  if (course.priceCents <= 0) redirect(`/${lang}/courses/${course.slug}`);
  if (await isEnrolled(user.id, course.id)) redirect(`/${lang}/courses/${course.slug}`);

  // Promo code: checked here again on the server, whatever the page showed.
  const promoRaw = String(formData.get("promo") ?? "").trim();
  const throttleKey = `promo:${user.id}`;
  let expectedFree = false;
  if (promoRaw) {
    if (await isLimited(throttleKey, 10, 15 * 60)) redirect(`${page}?error=promo_toomany`);
    const first = await quotePromo(db, { userId: user.id, course, code: promoRaw });
    if (!first.ok) {
      await hit(throttleKey, 15 * 60);
      redirect(`${page}?error=promo_${first.reason}`);
    }
    expectedFree = first.finalCents === 0;
  }

  if (!expectedFree) {
    if (!enabledProviders().includes(provider)) redirect(`${page}?error=method`);
    if (provider !== "manual" && !isEgyptianMobile(phone)) redirect(`${page}?error=phone`);
  }

  // Re-check and create the order in one transaction, so two students cannot both take the last use of a code.
  const created = await db.transaction(async (tx) => {
    const quote = promoRaw ? await quotePromo(tx, { userId: user.id, course, code: promoRaw }) : null;
    if (quote && !quote.ok) return { error: quote.reason };
    const amountCents = quote ? quote.finalCents : course.priceCents;
    if ((amountCents === 0) !== expectedFree) return { error: "changed" };
    const [row] = await tx
      .insert(orders)
      .values({
        userId: user.id,
        courseId: course.id,
        amountCents,
        provider: expectedFree ? "free" : provider,
        phone: phone || null,
        promoCodeId: quote ? quote.promo.id : null,
        promoCode: quote ? quote.promo.code : null,
        discountCents: quote ? quote.discountCents : 0,
      })
      .returning();
    return { order: row };
  });
  if ("error" in created) redirect(`${page}?error=promo_${created.error}`);
  const order = created.order;

  if (expectedFree) {
    await markOrderPaid(order.id, null);
    redirect(`/${lang}/orders/${order.id}`);
  }

  if (provider === "manual") redirect(`/${lang}/orders/${order.id}`);

  let target: string | null = null;
  try {
    const result =
      provider === "paymob"
        ? await createPaymobCheckout({
            orderId: order.id,
            amountCents: order.amountCents,
            title: pick(course, "title", lang),
            name: user.name,
            email: user.email,
            phone,
            lang,
          })
        : await createKashierCheckout({
            orderId: order.id,
            amountCents: order.amountCents,
            email: user.email,
            userId: user.id,
            lang,
          });
    await db.update(orders).set({ providerRef: result.ref }).where(eq(orders.id, order.id));
    target = result.url;
  } catch (error) {
    console.error("Could not start payment", error);
    await markOrderFailed(order.id);
  }

  redirect(target ?? `${page}?error=provider`);
}
