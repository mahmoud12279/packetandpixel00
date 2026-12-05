import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { reviewOrderAction } from "@/app/actions/orders";
import { db, schema } from "@/db";
import { promoText } from "@/lib/promo-i18n";
import { formatDate, formatMoney, getDictionary, hasLocale, pick } from "@/lib/i18n";

const badge = {
  pending: "bg-surface-2 text-muted",
  awaiting_review: "bg-brand text-on-brand",
  paid: "bg-ok/15 text-ok",
  failed: "bg-bad/15 text-bad",
  rejected: "bg-bad/15 text-bad",
} as const;

export default async function AdminOrders({ params }: PageProps<"/[lang]/admin/orders">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);

  const rows = await db
    .select({
      order: schema.orders,
      studentName: schema.users.name,
      studentEmail: schema.users.email,
      course: schema.courses,
    })
    .from(schema.orders)
    .innerJoin(schema.users, eq(schema.users.id, schema.orders.userId))
    .innerJoin(schema.courses, eq(schema.courses.id, schema.orders.courseId))
    .orderBy(desc(schema.orders.createdAt))
    .limit(300);

  if (rows.length === 0) return <p className="text-muted">{t.admin.noOrders}</p>;

  // Receipts waiting for a decision go first.
  rows.sort(
    (a, b) =>
      Number(b.order.status === "awaiting_review") - Number(a.order.status === "awaiting_review"),
  );

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full min-w-[820px] text-sm">
        <thead className="border-b border-line text-muted">
          <tr>
            {[t.admin.orderStudent, t.admin.orderCourse, t.admin.orderMethod, t.admin.orderAmount, t.admin.orderStatus, t.admin.orderDate].map(
              (h) => (
                <th key={h} className="px-4 py-3 text-start font-medium">
                  {h}
                </th>
              ),
            )}
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(({ order, studentName, studentEmail, course }) => (
            <tr key={order.id} className="align-top">
              <td className="px-4 py-3">
                <span className="block font-medium">{studentName}</span>
                <span className="ltr block text-start text-xs text-muted">{studentEmail}</span>
                {order.phone && <span className="ltr block text-start text-xs text-muted">{order.phone}</span>}
              </td>
              <td className="px-4 py-3">{pick(course, "title", lang)}</td>
              <td className="px-4 py-3">{order.provider === "free" ? promoText(lang).freeMethod : t.pay.methods[order.provider].title}</td>
              <td className="px-4 py-3 font-medium">
                {formatMoney(order.amountCents, lang)}
                {order.promoCode && (
                  <span className="ltr block text-start text-xs font-normal text-muted">
                    {order.promoCode} (-{formatMoney(order.discountCents, lang)})
                  </span>
                )}
              </td>
              <td className="px-4 py-3">
                <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${badge[order.status]}`}>
                  {t.pay.status[order.status]}
                </span>
              </td>
              <td className="px-4 py-3 text-muted">{formatDate(order.createdAt, lang)}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap items-center justify-end gap-3">
                  {order.receiptFileId && (
                    <a
                      href={`/api/files/${order.receiptFileId}`}
                      target="_blank"
                      rel="noopener"
                      className="font-medium text-accent underline underline-offset-4"
                    >
                      {t.admin.viewReceipt}
                    </a>
                  )}
                  {order.status !== "paid" && (
                    <form action={reviewOrderAction} className="flex gap-2">
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="orderId" value={order.id} />
                      <button
                        name="decision"
                        value="approve"
                        className="h-9 rounded-lg bg-brand px-3 text-xs font-semibold text-on-brand hover:bg-brand-strong"
                      >
                        {order.status === "awaiting_review" ? t.admin.approve : t.admin.markPaid}
                      </button>
                      {order.status === "awaiting_review" && (
                        <button
                          name="decision"
                          value="reject"
                          className="h-9 rounded-lg border border-line px-3 text-xs font-medium hover:border-bad hover:text-bad"
                        >
                          {t.admin.reject}
                        </button>
                      )}
                    </form>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
