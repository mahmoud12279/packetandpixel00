import { CheckCircle2, Clock, XCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { ReceiptUploader } from "@/components/receipt-uploader";
import { requireUser } from "@/lib/auth";
import { getCourseById } from "@/lib/courses";
import { promoText } from "@/lib/promo-i18n";
import { formatDate, formatMoney, getDictionary, hasLocale, pick } from "@/lib/i18n";
import { manualAccounts } from "@/lib/payments/config";
import { getOrder } from "@/lib/payments/orders";
import { syncOrder } from "@/lib/payments/sync";

export const metadata = { robots: { index: false } };

export default async function OrderPage({ params }: PageProps<"/[lang]/orders/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const user = await requireUser(lang, `/${lang}/orders/${id}`);

  let order = await getOrder(id);
  if (!order || (order.userId !== user.id && user.role !== "admin")) notFound();
  order = await syncOrder(order);

  const course = await getCourseById(order.courseId);
  if (!course) notFound();

  const t = getDictionary(lang);
  const status = order.status;
  const online = order.provider !== "manual";
  const accounts = manualAccounts();

  const tone =
    status === "paid"
      ? { box: "border-ok/50 bg-ok/10", text: "text-ok", Icon: CheckCircle2 }
      : status === "failed" || status === "rejected"
        ? { box: "border-bad/50 bg-bad/10", text: "text-bad", Icon: XCircle }
        : { box: "border-line bg-surface", text: "text-accent", Icon: Clock };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      {online && status === "pending" && <AutoRefresh />}

      <h1 className="text-3xl font-bold">{t.pay.orderTitle}</h1>

      <div className={`mt-6 rounded-2xl border p-6 ${tone.box}`} role="status">
        <p className={`flex items-center gap-2 text-lg font-semibold ${tone.text}`}>
          <tone.Icon size={22} aria-hidden />
          {t.pay.status[status]}
        </p>
        <p className="mt-2 text-muted">
          {t.pay.statusBody[order.provider === "manual" && status === "pending" ? "pending_manual" : status]}
        </p>

        {status === "paid" && (
          <Link
            href={`/${lang}/courses/${course.slug}/learn`}
            className="mt-5 inline-flex h-12 items-center rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand-strong"
          >
            {t.pay.startCourse}
          </Link>
        )}
        {(status === "failed" || (status === "rejected" && online)) && (
          <Link
            href={`/${lang}/checkout/${course.slug}`}
            className="mt-5 inline-flex h-12 items-center rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand-strong"
          >
            {t.pay.tryAgain}
          </Link>
        )}
      </div>

      {order.provider === "manual" && status !== "paid" && status !== "failed" && (
        <section className="mt-8 rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-lg font-semibold">{t.pay.manualTitle}</h2>
          <p className="mt-2 text-muted">{t.pay.manualSend}</p>
          <p className="mt-3 text-3xl font-bold">{formatMoney(order.amountCents, lang)}</p>

          <dl className="mt-5 space-y-3">
            {accounts.instapay && (
              <div>
                <dt className="text-sm text-muted">{t.pay.instapay}</dt>
                <dd className="ltr mt-0.5 select-all font-mono text-lg font-medium">{accounts.instapay}</dd>
              </div>
            )}
            {accounts.wallet && (
              <div>
                <dt className="text-sm text-muted">{t.pay.wallet}</dt>
                <dd className="ltr mt-0.5 select-all font-mono text-lg font-medium">{accounts.wallet}</dd>
              </div>
            )}
          </dl>

          <p className="mt-6 text-muted">{t.pay.manualAfter}</p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <ReceiptUploader
              orderId={order.id}
              hasReceipt={!!order.receiptFileId}
              labels={{
                upload: t.pay.uploadReceipt,
                replace: t.pay.replaceReceipt,
                uploading: t.pay.uploading,
                tooBig: t.pay.receiptTooBig,
                type: t.pay.receiptType,
              }}
            />
            {order.receiptFileId && (
              <a
                href={`/api/files/${order.receiptFileId}`}
                target="_blank"
                rel="noopener"
                className="text-sm font-medium text-accent underline underline-offset-4"
              >
                {t.pay.receiptCurrent}
              </a>
            )}
          </div>
        </section>
      )}

      <dl className="mt-8 grid gap-4 rounded-2xl border border-line bg-surface p-6 text-sm sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="text-muted">{t.nav.courses}</dt>
          <dd className="mt-0.5 font-medium">{pick(course, "title", lang)}</dd>
        </div>
        <div>
          <dt className="text-muted">{t.pay.amount}</dt>
          <dd className="mt-0.5 font-medium">{formatMoney(order.amountCents, lang)}</dd>
        </div>
        <div>
          <dt className="text-muted">{t.pay.method}</dt>
          <dd className="mt-0.5 font-medium">{order.provider === "free" ? promoText(lang).freeMethod : t.pay.methods[order.provider].title}</dd>
        </div>
        {order.promoCode && (
          <div>
            <dt className="text-muted">{promoText(lang).orderPromo}</dt>
            <dd className="ltr mt-0.5 font-mono">
              {order.promoCode} (-{formatMoney(order.discountCents, lang)})
            </dd>
          </div>
        )}
        <div>
          <dt className="text-muted">{t.pay.orderNumber}</dt>
          <dd className="ltr mt-0.5 font-mono">{order.id.slice(0, 8).toUpperCase()}</dd>
        </div>
        <div>
          <dt className="text-muted">{t.admin.orderDate}</dt>
          <dd className="mt-0.5">{formatDate(order.createdAt, lang)}</dd>
        </div>
      </dl>
    </div>
  );
}
