import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CertificateLookup } from "@/components/certificate-lookup";
import { growth } from "@/lib/growth-i18n";
import { hasLocale } from "@/lib/i18n";

export const metadata: Metadata = { title: "Verify a certificate" };

export default async function VerifyCertificate({ params, searchParams }: PageProps<"/[lang]/verify-certificate">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const code = Array.isArray(sp.code) ? sp.code[0] : sp.code;
  const g = growth(lang);
  return (
    <div className="mx-auto grid max-w-md px-4 py-14 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight">{g.vcTitle}</h1>
      <p className="mt-2 text-muted">{g.vcBody}</p>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <CertificateLookup lang={lang} initial={code?.slice(0, 24)} />
      </div>
    </div>
  );
}
