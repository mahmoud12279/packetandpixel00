"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Turnstile } from "@/components/turnstile";
import { requestResetAction, resetPasswordAction, resetWithCodeAction, type ResetState } from "@/app/actions/password";

const field =
  "mt-1.5 h-12 w-full rounded-lg border border-line bg-surface px-4 text-base text-text focus:border-brand focus:outline-none";
const button =
  "h-12 w-full rounded-lg bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-strong disabled:opacity-60";

function ErrorNote({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">
      {error}
    </p>
  );
}

export function ForgotForm({
  lang,
  labels,
  captchaKey = "",
}: {
  lang: string;
  captchaKey?: string;
  labels: {
    email: string;
    send: string;
    loading: string;
    sentTitle: string;
    sentBody: string;
    back: string;
    code: string;
    password: string;
    confirm: string;
    save: string;
    doneTitle: string;
    doneBody: string;
    login: string;
  };
}) {
  const [state, action, pending] = useActionState<ResetState, FormData>(requestResetAction, {});
  const [fin, finAction, finishing] = useActionState<ResetState, FormData>(resetWithCodeAction, {});

  if (fin.done) {
    return (
      <div role="status">
        <h2 className="text-xl font-semibold">{labels.doneTitle}</h2>
        <p className="mt-2 text-muted">{labels.doneBody}</p>
        <Link href={`/${lang}/login`} className="mt-6 inline-flex h-12 items-center rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand-strong">
          {labels.login}
        </Link>
      </div>
    );
  }

  if (state.sent) {
    return (
      <div>
        <div role="status">
          <h2 className="text-xl font-semibold">{labels.sentTitle}</h2>
          <p className="mt-2 text-muted">{labels.sentBody}</p>
        </div>
        <form action={finAction} className="mt-6 space-y-5">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="email" value={state.email ?? ""} />
          <ErrorNote error={fin.error} />
          <div>
            <label htmlFor="code" className="text-sm font-medium">{labels.code}</label>
            <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} dir="ltr" required className={`${field} text-start font-mono text-xl tracking-[0.4em]`} />
          </div>
          <div>
            <label htmlFor="password" className="text-sm font-medium">{labels.password}</label>
            <input id="password" name="password" type="password" dir="ltr" autoComplete="new-password" minLength={8} required className={`${field} text-start`} />
          </div>
          <div>
            <label htmlFor="confirm" className="text-sm font-medium">{labels.confirm}</label>
            <input id="confirm" name="confirm" type="password" dir="ltr" autoComplete="new-password" minLength={8} required className={`${field} text-start`} />
          </div>
          <button type="submit" disabled={finishing} className={button}>
            {finishing ? labels.loading : labels.save}
          </button>
        </form>
        <Link href={`/${lang}/login`} className="mt-6 inline-block text-sm font-medium text-accent underline underline-offset-4">
          {labels.back}
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="lang" value={lang} />
      <ErrorNote error={state.error} />
      <div>
        <label htmlFor="email" className="text-sm font-medium">{labels.email}</label>
        <input id="email" name="email" type="email" dir="ltr" autoComplete="email" required className={`${field} text-start`} />
      </div>
      <Turnstile siteKey={captchaKey} lang={lang} />
      <button type="submit" disabled={pending} className={button}>
        {pending ? labels.loading : labels.send}
      </button>
    </form>
  );
}

export function ResetForm({
  lang,
  token,
  labels,
}: {
  lang: string;
  token: string;
  labels: {
    password: string;
    confirm: string;
    save: string;
    loading: string;
    doneTitle: string;
    doneBody: string;
    login: string;
  };
}) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPasswordAction, {});

  if (state.done) {
    return (
      <div role="status">
        <h2 className="text-xl font-semibold">{labels.doneTitle}</h2>
        <p className="mt-2 text-muted">{labels.doneBody}</p>
        <Link href={`/${lang}/login`} className="mt-6 inline-flex h-12 items-center rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand-strong">
          {labels.login}
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="token" value={token} />
      <ErrorNote error={state.error} />
      <div>
        <label htmlFor="password" className="text-sm font-medium">{labels.password}</label>
        <input id="password" name="password" type="password" dir="ltr" autoComplete="new-password" minLength={8} required className={`${field} text-start`} />
      </div>
      <div>
        <label htmlFor="confirm" className="text-sm font-medium">{labels.confirm}</label>
        <input id="confirm" name="confirm" type="password" dir="ltr" autoComplete="new-password" minLength={8} required className={`${field} text-start`} />
      </div>
      <button type="submit" disabled={pending} className={button}>
        {pending ? labels.loading : labels.save}
      </button>
    </form>
  );
}
