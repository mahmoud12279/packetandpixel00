import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { VerifyEmailForms } from "@/components/verify-forms";
import { getUser } from "@/lib/auth";
import { growth } from "@/lib/growth-i18n";
import { hasLocale } from "@/lib/i18n";

export const metadata: Metadata = { robots: { index: false } };

export default async function VerifyEmailPage({ params, searchParams }: PageProps<"/[lang]/verify-email">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const user = await getUser();
  if (!user) redirect(`/${lang}/login`);
  const sp = await searchParams;
  const raw = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const next = raw && raw.startsWith(`/${lang}/`) && !raw.startsWith("//") ? raw : `/${lang}/dashboard`;
  if (user.emailVerifiedAt) redirect(next);
  const g = growth(lang);
  return (
    <div className="mx-auto grid max-w-md px-4 py-14 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight">{g.verifyTitle}</h1>
      <p className="mt-2 text-muted">{g.verifyBody}</p>
      <p className="ltr mt-1 text-sm text-muted">{user.email}</p>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <VerifyEmailForms lang={lang} next={next} />
      </div>
    </div>
  );
}
