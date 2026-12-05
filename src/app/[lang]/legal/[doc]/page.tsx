import { notFound } from "next/navigation";
import { account } from "@/lib/account-i18n";
import { formatDate, hasLocale } from "@/lib/i18n";
import { LEGAL_UPDATED, legalSections, supportEmail, type LegalDoc, legalDocs } from "@/lib/legal";

export async function generateMetadata({ params }: PageProps<"/[lang]/legal/[doc]">) {
  const { lang, doc } = await params;
  if (!hasLocale(lang) || !legalDocs.includes(doc as LegalDoc)) return {};
  return { title: account(lang).legalTitle[doc as LegalDoc] };
}

export default async function LegalPage({ params }: PageProps<"/[lang]/legal/[doc]">) {
  const { lang, doc } = await params;
  if (!hasLocale(lang) || !legalDocs.includes(doc as LegalDoc)) notFound();
  const a = account(lang);
  const email = supportEmail();

  return (
    <article className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{a.legalTitle[doc as LegalDoc]}</h1>
      <p className="mt-2 text-sm text-muted">
        {a.legalUpdated}: {formatDate(new Date(LEGAL_UPDATED), lang)}
      </p>
      {legalSections(doc as LegalDoc, lang).map((s) => (
        <section key={s.h} className="mt-8">
          <h2 className="text-lg font-semibold">{s.h}</h2>
          {s.p.map((para) => (
            <p key={para} className="mt-2 leading-relaxed text-muted">
              {para}
            </p>
          ))}
        </section>
      ))}
      {email && (
        <p className="mt-10 text-sm">
          <a className="ltr font-medium text-accent underline underline-offset-4" href={`mailto:${email}`}>
            {email}
          </a>
        </p>
      )}
    </article>
  );
}
