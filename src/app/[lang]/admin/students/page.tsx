import { desc, isNull, like, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import { setRoleAction } from "@/app/actions/admin";
import { db, schema } from "@/db";
import { ResetLinkButton } from "@/components/admin/reset-link-button";
import { account } from "@/lib/account-i18n";
import { markVerifiedAction } from "@/app/actions/verify";
import { growth } from "@/lib/growth-i18n";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { promoText } from "@/lib/promo-i18n";
import { ensurePublicId } from "@/lib/student-id";
import { formatDate, getDictionary, hasLocale, num } from "@/lib/i18n";

export default async function AdminStudents({ params, searchParams }: PageProps<"/[lang]/admin/students">) {
  const { lang } = await params;
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 80) ?? "";
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  const me = await getUser();

  // Accounts that signed up before student IDs existed get one here, so every row has an ID.
  const missing = await db.select({ id: schema.users.id }).from(schema.users).where(isNull(schema.users.publicId));
  for (const m of missing) await ensurePublicId(m.id);

  const p = promoText(lang);
  const g = growth(lang);
  // A % or _ typed in the box simply acts as a wildcard, which is harmless in an admin-only search.
  const escaped = q;
  const users = await db
    .select()
    .from(schema.users)
    .where(
      q
        ? or(
            like(schema.users.publicId, `%${escaped.toUpperCase()}%`),
            like(schema.users.name, `%${escaped}%`),
            like(schema.users.email, `%${escaped.toLowerCase()}%`),
          )
        : undefined,
    )
    .orderBy(desc(schema.users.createdAt))
    .limit(500);
  const enrollRows = await db.select().from(schema.enrollments);
  const counts = new Map<string, number>();
  for (const e of enrollRows) counts.set(e.userId, (counts.get(e.userId) ?? 0) + 1);

  const searchBar = (
    <form action={`/${lang}/admin/students`} className="mb-5 flex gap-2">
      <input
        name="q"
        defaultValue={q}
        placeholder={p.searchStudents}
        aria-label={p.searchStudents}
        dir="ltr"
        className="h-11 w-full max-w-md rounded-lg border border-line bg-surface px-4 text-start focus:border-brand focus:outline-none"
      />
      <button type="submit" className="h-11 rounded-lg bg-brand px-5 font-semibold text-on-brand hover:bg-brand-strong">
        {p.search}
      </button>
    </form>
  );

  if (users.length === 0) {
    return (
      <div>
        {searchBar}
        <p className="text-muted">{q ? p.noMatch : t.admin.noStudents}</p>
      </div>
    );
  }

  return (
    <div>
    {searchBar}
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full min-w-[980px] text-sm">
        <thead className="border-b border-line text-start text-muted">
          <tr>
            <th className="px-4 py-3 text-start font-medium">{p.studentId}</th>
            <th className="px-4 py-3 text-start font-medium">{t.admin.studentName}</th>
            <th className="px-4 py-3 text-start font-medium">{t.admin.studentEmail}</th>
            <th className="px-4 py-3 text-start font-medium">{t.admin.joined}</th>
            <th className="px-4 py-3 text-start font-medium">{t.admin.enrolledIn}</th>
            <th className="px-4 py-3 text-start font-medium">{g.status}</th>
            <th className="px-4 py-3" />
            <th className="px-4 py-3" />
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {users.map((u) => (
            <tr key={u.id}>
              <td className="ltr px-4 py-3 text-start font-mono text-xs">{u.publicId}</td>
              <td className="px-4 py-3 font-medium">
                {u.name}
                {u.role === "admin" && (
                  <span className="ms-2 rounded-full bg-brand px-2 py-0.5 text-xs text-on-brand">
                    {t.nav.admin}
                  </span>
                )}
              </td>
              <td className="ltr px-4 py-3 text-start text-muted">{u.email}</td>
              <td className="px-4 py-3 text-muted">{formatDate(u.createdAt, lang)}</td>
              <td className="px-4 py-3">{num(counts.get(u.id) ?? 0, lang)}</td>
              <td className="px-4 py-3">
                {u.emailVerifiedAt || u.role === "admin" ? (
                  <span className="text-ok">{g.verifiedBadge}</span>
                ) : (
                  <form action={markVerifiedAction} className="flex items-center gap-2">
                    <span className="text-muted">{g.unverifiedBadge}</span>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="userId" value={u.id} />
                    <button type="submit" className="text-xs font-medium text-accent underline underline-offset-4">{g.markVerified}</button>
                  </form>
                )}
              </td>
              <td className="px-4 py-3">
                <Link href={`/${lang}/admin/students/${u.id}`} className="text-sm font-medium text-accent underline underline-offset-4">
                  {g.viewStudent}
                </Link>
              </td>
              <td className="px-4 py-3">
                <ResetLinkButton lang={lang} userId={u.id} label={account(lang).adminReset} hint={account(lang).adminResetHint} />
              </td>
              <td className="px-4 py-3 text-end">
                {me?.id !== u.id && (
                  <form action={setRoleAction}>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="userId" value={u.id} />
                    <input type="hidden" name="role" value={u.role === "admin" ? "student" : "admin"} />
                    <button
                      type="submit"
                      className="text-sm font-medium text-accent underline underline-offset-4"
                    >
                      {u.role === "admin" ? t.admin.removeAdmin : t.admin.makeAdmin}
                    </button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </div>
  );
}
