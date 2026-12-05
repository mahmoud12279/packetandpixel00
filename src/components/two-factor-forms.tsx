"use client";

import { useActionState } from "react";
import {
  beginTwoFactorAction,
  confirmTwoFactorAction,
  disableTwoFactorAction,
  regenerateCodesAction,
  verifyLoginAction,
  type SecState,
} from "@/app/actions/security";
import { sec } from "@/lib/security-i18n";

const field =
  "mt-1.5 h-12 w-full rounded-lg border border-line bg-surface px-4 text-base text-text focus:border-brand focus:outline-none";
const button =
  "h-11 rounded-lg bg-brand px-6 font-semibold text-on-brand transition-colors hover:bg-brand-strong disabled:opacity-60";
const ghost =
  "h-11 rounded-lg border border-line px-6 font-semibold transition-colors hover:border-brand disabled:opacity-60";

function Note({ state }: { state: SecState }) {
  if (state.error && state.error !== "login")
    return (
      <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p role="status" className="rounded-lg border border-ok/40 bg-ok/10 px-4 py-3 text-sm text-ok">
        {state.ok}
      </p>
    );
  return null;
}

function Codes({ lang, codes }: { lang: string; codes: string[] }) {
  const m = sec(lang === "en" ? "en" : "ar");
  return (
    <div className="rounded-xl border border-brand/60 bg-brand/10 p-5" data-testid="recovery-codes">
      <h3 className="font-semibold">{m.recoveryTitle}</h3>
      <p className="mt-1 text-sm text-muted">{m.recoveryBody}</p>
      <ul className="ltr mt-4 grid grid-cols-2 gap-2 font-mono text-lg tracking-wider">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </div>
  );
}

/** Turn 2FA on: QR code, then a confirming code, then the one-time recovery codes. */
export function EnableTwoFactor({ lang }: { lang: string }) {
  const m = sec(lang === "en" ? "en" : "ar");
  const [begin, beginAction, beginning] = useActionState<SecState, FormData>(beginTwoFactorAction, {});
  const [confirm, confirmAction, confirming] = useActionState<SecState, FormData>(confirmTwoFactorAction, {});
  const setup = confirm.setup ?? begin.setup;

  if (confirm.codes)
    return (
      <div className="space-y-4">
        <Note state={confirm} />
        <Codes lang={lang} codes={confirm.codes} />
      </div>
    );

  if (!setup)
    return (
      <form action={beginAction}>
        <input type="hidden" name="lang" value={lang} />
        <Note state={begin} />
        <button type="submit" disabled={beginning} className={button}>
          {m.start}
        </button>
      </form>
    );

  return (
    <form action={confirmAction} className="space-y-4">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="sealed" value={setup.sealed} />
      <p className="text-sm text-muted">{m.scan}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="QR" width={220} height={220} className="rounded-lg bg-white p-2" />
      <p className="text-sm text-muted">
        {m.manualKey} <span className="ltr select-all font-mono tracking-wider text-text">{setup.key}</span>
      </p>
      <Note state={confirm} />
      <div>
        <label htmlFor="totp-code" className="text-sm font-medium">{m.code}</label>
        <input
          id="totp-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={7}
          dir="ltr"
          required
          className={`${field} text-start font-mono tracking-widest`}
        />
      </div>
      <button type="submit" disabled={confirming} className={button}>
        {m.confirm}
      </button>
    </form>
  );
}

/** Shown while 2FA is on: renew recovery codes or turn it off (both ask for the password). */
export function ManageTwoFactor({ lang }: { lang: string }) {
  const m = sec(lang === "en" ? "en" : "ar");
  const [off, offAction, offing] = useActionState<SecState, FormData>(disableTwoFactorAction, {});
  const [regen, regenAction, regening] = useActionState<SecState, FormData>(regenerateCodesAction, {});
  return (
    <div className="space-y-6">
      <form action={regenAction} className="space-y-3">
        <input type="hidden" name="lang" value={lang} />
        <Note state={regen} />
        {regen.codes && <Codes lang={lang} codes={regen.codes} />}
        <label htmlFor="regen-pw" className="text-sm font-medium">{m.regen}</label>
        <input id="regen-pw" name="password" type="password" dir="ltr" autoComplete="current-password" required className={`${field} text-start`} />
        <button type="submit" disabled={regening} className={ghost}>{m.regen}</button>
      </form>
      <form action={offAction} className="space-y-3">
        <input type="hidden" name="lang" value={lang} />
        <Note state={off} />
        <label htmlFor="off-pw" className="text-sm font-medium">{m.disableHint}</label>
        <input id="off-pw" name="password" type="password" dir="ltr" autoComplete="current-password" required className={`${field} text-start`} />
        <button type="submit" disabled={offing} className={ghost}>{m.disable}</button>
      </form>
    </div>
  );
}

/** Login step 2. */
export function LoginCodeForm({ lang }: { lang: string }) {
  const m = sec(lang === "en" ? "en" : "ar");
  const [state, action, pending] = useActionState<SecState, FormData>(verifyLoginAction, {});
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="lang" value={lang} />
      <Note state={state} />
      <div>
        <label htmlFor="login-code" className="text-sm font-medium">{m.code}</label>
        <input
          id="login-code"
          name="code"
          autoComplete="one-time-code"
          autoFocus
          dir="ltr"
          required
          maxLength={32}
          className={`${field} text-start font-mono tracking-widest`}
        />
      </div>
      <button type="submit" disabled={pending} className={`${button} w-full h-12`}>
        {m.verify}
      </button>
    </form>
  );
}
