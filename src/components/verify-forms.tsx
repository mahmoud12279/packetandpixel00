"use client";

import { useActionState } from "react";
import { resendCodeAction, verifyEmailAction, type VerifyState } from "@/app/actions/verify";
import { growth } from "@/lib/growth-i18n";

const field =
  "mt-1.5 h-12 w-full rounded-lg border border-line bg-surface px-4 text-start font-mono text-xl tracking-[0.4em] text-text focus:border-brand focus:outline-none";

function Note({ state }: { state: VerifyState }) {
  if (state.error)
    return <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>;
  if (state.ok)
    return <p role="status" className="rounded-lg border border-ok/40 bg-ok/10 px-4 py-3 text-sm text-ok">{state.ok}</p>;
  return null;
}

export function VerifyEmailForms({ lang, next }: { lang: "ar" | "en"; next: string }) {
  const g = growth(lang);
  const [check, checkAction, checking] = useActionState<VerifyState, FormData>(verifyEmailAction, {});
  const [again, againAction, sending] = useActionState<VerifyState, FormData>(resendCodeAction, {});
  return (
    <div className="space-y-6">
      <form action={checkAction} className="space-y-4">
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="next" value={next} />
        <Note state={check} />
        <div>
          <label htmlFor="verify-code" className="text-sm font-medium">{g.verifyCode}</label>
          <input id="verify-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} dir="ltr" required autoFocus className={field} />
        </div>
        <button type="submit" disabled={checking} className="h-12 w-full rounded-lg bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-strong disabled:opacity-60">
          {g.verifyBtn}
        </button>
      </form>
      <form action={againAction} className="space-y-3 border-t border-line pt-5">
        <input type="hidden" name="lang" value={lang} />
        <Note state={again} />
        <button type="submit" disabled={sending} className="text-sm font-medium text-accent underline underline-offset-4 disabled:opacity-60">
          {g.verifyResend}
        </button>
      </form>
    </div>
  );
}
