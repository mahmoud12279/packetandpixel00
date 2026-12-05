import Link from "next/link";
import { and, eq, gt, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { createHash } from "node:crypto";
import { db, schema } from "@/db";
import { ResetForm } from "@/components/reset-forms";
import { account } from "@/lib/account-i18n";
import { getDictionary, hasLocale } from "@/lib/i18n";

export const metadata = { robots: { index: false, follow: false } };

export default async function ResetPage({ params }: PageProps<"/[lang]/reset/[token]">) {
  const { lang, token } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  const a = account(lang);

  const [row] = await db
    .select({ id: schema.passwordResets.id })
    .from(schema.passwordResets)
    .where(
      and(
        eq(schema.passwordResets.tokenHash, createHash("sha256").update(token).digest("hex")),
        isNull(schema.passwordResets.usedAt),
        gt(schema.passwordResets.expiresAt, new Date()),
      ),
    )
    .limit(1);

  return (
    <div className="mx-auto grid max-w-md px-4 py-14 sm:py-20">
      {row ? (
        <>
          <h1 className="text-3xl font-semibold tracking-tight">{a.resetTitle}</h1>
          <div className="mt-8 rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
            <ResetForm
              lang={lang}
              token={token}
              labels={{
                password: a.newPassword,
                confirm: a.confirmPassword,
                save: a.savePassword,
                loading: t.common.loading,
                doneTitle: a.doneTitle,
                doneBody: a.doneBody,
                login: t.nav.login,
              }}
            />
          </div>
        </>
      ) : (
        <div role="alert">
          <h1 className="text-2xl font-semibold">{a.badLink}</h1>
          <p className="mt-2 text-muted">{a.badLinkBody}</p>
          <Link href={`/${lang}/forgot`} className="mt-6 inline-block font-medium text-accent underline underline-offset-4">
            {a.forgotTitle}
          </Link>
        </div>
      )}
    </div>
  );
}
