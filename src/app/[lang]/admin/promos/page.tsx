import { count, desc, eq, and, inArray, or, gt } from "drizzle-orm";
import { notFound } from "next/navigation";
import { deletePromoAction, togglePromoAction } from "@/app/actions/promos";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { PromoForm } from "@/components/admin/promo-form";
import { db, schema } from "@/db";
import { formatDate, formatMoney, hasLocale, num, pick } from "@/lib/i18n";
import { holdCutoff, isPast } from "@/lib/promo";
import { promoText } from "@/lib/promo-i18n";

const badge = {
  active: "bg-ok/15 text-ok",
  disabled: "bg-surface-2 text-muted",
  expired: "bg-bad/15 text-bad",
  usedUp: "bg-bad/15 text-bad",
} as const;

export default async function AdminPromos({ params }: PageProps<"/[lang]/admin/promos">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const p = promoText(lang);

  const courses = await db.select().from(schema.courses).orderBy(desc(schema.courses.createdAt));
  const promos = await db.select().from(schema.promoCodes).orderBy(desc(schema.promoCodes.createdAt));

  // Same counting rule as checkout: paid, awaiting review, or an unpaid order from the last hour.
  const used = await db
    .select({ id: schema.orders.promoCodeId, c: count() })
    .from(schema.orders)
    .where(
      or(
        inArray(schema.orders.status, ["awaiting_review", "paid"]),
        and(eq(schema.orders.status, "pending"), gt(schema.orders.createdAt, holdCutoff())),
      ),
    )
    .groupBy(schema.orders.promoCodeId);
  const usedBy = new Map(used.map((r) => [r.id, r.c]));
  const titleOf = new Map(courses.map((c) => [c.id, pick(c, "title", lang)]));

  return (
    <div className="space-y-10">
      <div>
        <h2 className="text-2xl font-bold">{p.title}</h2>
        <p className="mt-1 text-muted">{p.intro}</p>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <h3 className="mb-5 text-lg font-semibold">{p.newCode}</h3>
        <PromoForm lang={lang} courses={courses.map((c) => ({ id: c.id, title: pick(c, "title", lang) }))} />
      </section>

      {promos.length === 0 ? (
        <p className="text-muted">{p.none}</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                {[p.code, p.colDiscount, p.colCourse, p.colUses, p.colExpires, p.colStatus].map((h) => (
                  <th key={h} className="px-4 py-3 text-start font-medium">{h}</th>
                ))}
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {promos.map((promo) => {
                const n = usedBy.get(promo.id) ?? 0;
                const expired = !!promo.expiresAt && isPast(promo.expiresAt);
                const usedUp = promo.maxUses !== null && n >= promo.maxUses;
                const status = !promo.active ? "disabled" : expired ? "expired" : usedUp ? "usedUp" : "active";
                const label = { active: p.active, disabled: p.disabled, expired: p.expired, usedUp: p.usedUp }[status];
                return (
                  <tr key={promo.id} className="align-top">
                    <td className="ltr px-4 py-3 text-start font-mono font-semibold">{promo.code}</td>
                    <td className="px-4 py-3">
                      {promo.kind === "percent" ? `${num(promo.value, lang)}%` : formatMoney(promo.value, lang)}
                    </td>
                    <td className="px-4 py-3">{promo.courseId ? (titleOf.get(promo.courseId) ?? "-") : p.allCourses}</td>
                    <td className="px-4 py-3">
                      {num(n, lang)} / {promo.maxUses === null ? p.unlimited : num(promo.maxUses, lang)}
                    </td>
                    <td className="px-4 py-3 text-muted">{promo.expiresAt ? formatDate(promo.expiresAt, lang) : p.never}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${badge[status]}`}>{label}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-4">
                        <form action={togglePromoAction}>
                          <input type="hidden" name="lang" value={lang} />
                          <input type="hidden" name="id" value={promo.id} />
                          <button type="submit" className="text-sm font-medium text-accent underline underline-offset-4">
                            {promo.active ? p.disable : p.enable}
                          </button>
                        </form>
                        <form action={deletePromoAction}>
                          <input type="hidden" name="lang" value={lang} />
                          <input type="hidden" name="id" value={promo.id} />
                          <ConfirmButton message={p.removeConfirm} className="text-sm text-muted hover:text-bad">
                            {p.remove}
                          </ConfirmButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
