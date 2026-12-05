"use client";

import { useActionState } from "react";
import { lookupCertificateAction, type LookupState } from "@/app/actions/certificate";
import { growth } from "@/lib/growth-i18n";

export function CertificateLookup({ lang, initial }: { lang: "ar" | "en"; initial?: string }) {
  const g = growth(lang);
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupCertificateAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="lang" value={lang} />
      {state.error && (
        <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>
      )}
      <div>
        <label htmlFor="cert-code" className="text-sm font-medium">{g.vcCode}</label>
        <input
          id="cert-code"
          name="code"
          defaultValue={initial}
          placeholder="PP-XXXXX-XXXXX"
          dir="ltr"
          autoComplete="off"
          maxLength={24}
          required
          className="mt-1.5 h-12 w-full rounded-lg border border-line bg-surface px-4 text-start font-mono text-lg uppercase tracking-wider text-text focus:border-brand focus:outline-none"
        />
      </div>
      <button type="submit" disabled={pending} className="h-12 w-full rounded-lg bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-strong disabled:opacity-60">
        {g.vcBtn}
      </button>
    </form>
  );
}
