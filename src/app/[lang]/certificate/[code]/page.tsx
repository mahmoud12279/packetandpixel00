import { BadgeCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { growth } from "@/lib/growth-i18n";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { db, schema } from "@/db";
import { ensurePublicId } from "@/lib/student-id";
import { promoText } from "@/lib/promo-i18n";
import { formatDate, getDictionary, hasLocale, pick } from "@/lib/i18n";

export const metadata: Metadata = { robots: { index: false } };

export default async function CertificatePage({
  params,
}: PageProps<"/[lang]/certificate/[code]">) {
  const { lang, code } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);

  const [row] = await db
    .select({
      code: schema.certificates.code,
      issuedAt: schema.certificates.issuedAt,
      studentName: schema.users.name,
      studentId: schema.users.id,
      publicId: schema.users.publicId,
      course: schema.courses,
    })
    .from(schema.certificates)
    .innerJoin(schema.users, eq(schema.users.id, schema.certificates.userId))
    .innerJoin(schema.courses, eq(schema.courses.id, schema.certificates.courseId))
    .where(eq(schema.certificates.code, code.toUpperCase()))
    .limit(1);

  if (!row) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">{t.certificate.notFound}</h1>
        <p className="mt-2 text-muted">{t.certificate.notFoundBody}</p>
      </div>
    );
  }

  const publicId = row.publicId ?? (await ensurePublicId(row.studentId));
  // The QR points at this same page, so anyone holding a printout can confirm it is genuine.
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const verifyUrl = `${site}/${lang}/certificate/${row.code}`;
  const qr = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 132 });

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="no-print mb-5 inline-flex items-center gap-2 rounded-full border border-ok/40 bg-ok/10 px-4 py-1.5 text-sm text-ok">
        <BadgeCheck size={16} aria-hidden />
        {t.certificate.valid}
      </p>

      <div className="relative overflow-hidden rounded-3xl border-2 border-brand bg-surface p-8 text-center sm:p-14 print:border-black print:bg-white print:text-black">
        <div className="pixel-field pointer-events-none absolute inset-0 opacity-30" aria-hidden />
        <div className="relative">
          <Image
            src="/brand/logo.webp"
            alt="packetandpixel"
            width={88}
            height={88}
            className="mx-auto rounded-full"
          />
          <h1 className="mt-6 text-2xl font-bold sm:text-3xl">{t.certificate.title}</h1>
          <p className="mt-8 text-muted">{t.certificate.awardedTo}</p>
          <p className="mt-2 text-3xl font-bold text-accent sm:text-5xl print:text-black">
            {row.studentName}
          </p>
          <p className="mt-6 text-muted">{t.certificate.completed}</p>
          <p className="mx-auto mt-2 max-w-xl text-xl font-semibold sm:text-2xl">
            {pick(row.course, "title", lang)}
          </p>

          <dl className="mt-10 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">{t.certificate.issued}</dt>
              <dd className="mt-0.5 font-medium">{formatDate(row.issuedAt, lang)}</dd>
            </div>
            <div>
              <dt className="text-muted">{promoText(lang).studentId}</dt>
              <dd className="ltr mt-0.5 font-mono font-medium">{publicId}</dd>
            </div>
            <div>
              <dt className="text-muted">{t.certificate.code}</dt>
              <dd className="ltr mt-0.5 font-mono font-medium">{row.code}</dd>
            </div>
          </dl>
          <div className="mt-8 flex flex-col items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR" width={96} height={96} className="rounded bg-white p-1" />
            <p className="ltr text-xs text-muted print:text-black">
              {growth(lang).vcPrintNote} {site.replace(/^https?:\/\//, "")}/{lang}/verify-certificate
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 flex justify-center">
        <PrintButton label={t.certificate.print} />
      </div>
    </div>
  );
}
