import { desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { formatDate, hasLocale } from "@/lib/i18n";
import { ALERT_ACTIONS, sec } from "@/lib/security-i18n";

export default async function AdminSecurity({ params, searchParams }: PageProps<"/[lang]/admin/security">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { alerts } = await searchParams;
  const onlyAlerts = alerts === "1";
  const m = sec(lang);

  const rows = await db
    .select({
      id: schema.auditLog.id,
      at: schema.auditLog.at,
      action: schema.auditLog.action,
      ip: schema.auditLog.ip,
      detail: schema.auditLog.detail,
      email: schema.users.email,
    })
    .from(schema.auditLog)
    .leftJoin(schema.users, eq(schema.users.id, schema.auditLog.userId))
    .where(onlyAlerts ? inArray(schema.auditLog.action, ALERT_ACTIONS) : undefined)
    .orderBy(desc(schema.auditLog.at))
    .limit(200);

  const base = `/${lang}/admin/security`;
  return (
    <div>
      <h1 className="text-2xl font-semibold">{m.logTitle}</h1>
      <p className="mt-1 text-muted">{m.logBody}</p>
      <div className="mt-5 flex gap-2 text-sm">
        <Link href={base} className={`rounded-full border px-4 py-1.5 ${!onlyAlerts ? "border-brand bg-brand/15" : "border-line"}`}>
          {lang === "ar" ? "الكل" : "All"}
        </Link>
        <Link href={`${base}?alerts=1`} className={`rounded-full border px-4 py-1.5 ${onlyAlerts ? "border-brand bg-brand/15" : "border-line"}`}>
          {m.filter}
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="mt-8 text-muted">{m.empty}</p>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[640px] text-start text-sm">
            <thead className="bg-surface-2 text-muted">
              <tr>
                {[m.when, m.what, m.who, m.ip, m.detail].map((h) => (
                  <th key={h} className="px-4 py-3 text-start font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <td className="whitespace-nowrap px-4 py-2.5">{formatDate(r.at, lang)} {r.at.toISOString().slice(11, 16)}</td>
                  <td className={`px-4 py-2.5 ${ALERT_ACTIONS.includes(r.action) ? "font-semibold text-bad" : ""}`}>
                    {m.actions[r.action] ?? r.action}
                  </td>
                  <td className="ltr px-4 py-2.5">{r.email ?? "-"}</td>
                  <td className="ltr px-4 py-2.5 font-mono text-xs">{r.ip ?? "-"}</td>
                  <td className="ltr px-4 py-2.5 text-muted">{r.detail ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
