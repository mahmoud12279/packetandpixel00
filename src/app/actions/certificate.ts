"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { growth } from "@/lib/growth-i18n";
import { getDictionary, hasLocale, type Locale } from "@/lib/i18n";
import { clientIp, limit } from "@/lib/throttle";

export type LookupState = { error?: string };

/** Looks a certificate code up. Limited per address so codes cannot be guessed by brute force. */
export async function lookupCertificateAction(_: LookupState, formData: FormData): Promise<LookupState> {
  const raw = String(formData.get("lang"));
  const lang: Locale = hasLocale(raw) ? raw : "ar";
  const g = growth(lang);
  const t = getDictionary(lang);
  if (await limit(`cert:${await clientIp()}`, 20, 600)) return { error: g.vcTooMany };

  // Accept the code with or without dashes and in any case: "pp ab12c-de34f" is fine.
  const compact = String(formData.get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = compact.match(/^PP([A-Z0-9]{5})([A-Z0-9]{5})$/);
  const code = m ? `PP-${m[1]}-${m[2]}` : "";
  if (code) {
    const [row] = await db.select({ code: schema.certificates.code }).from(schema.certificates).where(eq(schema.certificates.code, code)).limit(1);
    if (row) redirect(`/${lang}/certificate/${row.code}`);
  }
  return { error: t.certificate.notFoundBody };
}
