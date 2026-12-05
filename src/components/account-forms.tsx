"use client";

import { useActionState } from "react";
import { changePasswordAction, updateNameAction, type AccountState } from "@/app/actions/account";

const field =
  "mt-1.5 h-12 w-full rounded-lg border border-line bg-surface px-4 text-base text-text focus:border-brand focus:outline-none";
const button =
  "h-11 rounded-lg bg-brand px-6 font-semibold text-on-brand transition-colors hover:bg-brand-strong disabled:opacity-60";

function Note({ state }: { state: AccountState }) {
  if (state.error)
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

export function NameForm({
  lang,
  name,
  email,
  labels,
}: {
  lang: string;
  name: string;
  email: string;
  labels: { name: string; email: string; save: string; loading: string };
}) {
  const [state, action, pending] = useActionState<AccountState, FormData>(updateNameAction, {});
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="lang" value={lang} />
      <Note state={state} />
      <div>
        <label htmlFor="name" className="text-sm font-medium">{labels.name}</label>
        <input id="name" name="name" defaultValue={name} autoComplete="name" required className={field} />
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium">{labels.email}</label>
        <input id="email" value={email} readOnly dir="ltr" className={`${field} text-start text-muted`} />
      </div>
      <button type="submit" disabled={pending} className={button}>
        {pending ? labels.loading : labels.save}
      </button>
    </form>
  );
}

export function PasswordForm({
  lang,
  labels,
}: {
  lang: string;
  labels: { current: string; password: string; confirm: string; save: string; loading: string };
}) {
  const [state, action, pending] = useActionState<AccountState, FormData>(changePasswordAction, {});
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="lang" value={lang} />
      <Note state={state} />
      {(
        [
          ["current", labels.current, "current-password"],
          ["password", labels.password, "new-password"],
          ["confirm", labels.confirm, "new-password"],
        ] as const
      ).map(([id, label, auto]) => (
        <div key={id}>
          <label htmlFor={id} className="text-sm font-medium">{label}</label>
          <input id={id} name={id} type="password" dir="ltr" autoComplete={auto} required className={`${field} text-start`} />
        </div>
      ))}
      <button type="submit" disabled={pending} className={button}>
        {pending ? labels.loading : labels.save}
      </button>
    </form>
  );
}
