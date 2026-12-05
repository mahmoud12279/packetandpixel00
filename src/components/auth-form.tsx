"use client";

import { useActionState } from "react";
import type { AuthState } from "@/app/actions/auth";
import { Turnstile } from "@/components/turnstile";

type Labels = {
  name: string;
  email: string;
  password: string;
  passwordHint: string;
  submit: string;
  loading: string;
};

export function AuthForm({
  mode,
  action,
  lang,
  next,
  labels,
  captchaKey = "",
}: {
  mode: "login" | "register";
  action: (prev: AuthState, formData: FormData) => Promise<AuthState>;
  lang: string;
  next?: string;
  labels: Labels;
  captchaKey?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  const field =
    "mt-1.5 h-12 w-full rounded-lg border border-line bg-surface px-4 text-base text-text placeholder:text-muted focus:border-brand focus:outline-none aria-[invalid=true]:border-bad";

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {next && <input type="hidden" name="next" value={next} />}
      {/* Honeypot: invisible to people, tempting to bots. */}
      <div aria-hidden="true" className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.error && (
        <p
          role="alert"
          className="rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad"
        >
          {state.error}
        </p>
      )}

      {mode === "register" && (
        <div>
          <label htmlFor="name" className="text-sm font-medium">
            {labels.name}
          </label>
          <input
            id="name"
            name="name"
            autoComplete="name"
            required
            aria-invalid={!!state.fields?.name}
            aria-describedby={state.fields?.name ? "name-err" : undefined}
            className={field}
          />
          {state.fields?.name && (
            <p id="name-err" className="mt-1.5 text-sm text-bad">
              {state.fields.name}
            </p>
          )}
        </div>
      )}

      <div>
        <label htmlFor="email" className="text-sm font-medium">
          {labels.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          dir="ltr"
          required
          aria-invalid={!!state.fields?.email}
          aria-describedby={state.fields?.email ? "email-err" : undefined}
          className={`${field} text-start`}
        />
        {state.fields?.email && (
          <p id="email-err" className="mt-1.5 text-sm text-bad">
            {state.fields.email}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="password" className="text-sm font-medium">
          {labels.password}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          dir="ltr"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          aria-invalid={!!state.fields?.password}
          aria-describedby="password-hint"
          className={`${field} text-start`}
        />
        <p
          id="password-hint"
          className={`mt-1.5 text-sm ${state.fields?.password ? "text-bad" : "text-muted"}`}
        >
          {mode === "register" ? (state.fields?.password ?? labels.passwordHint) : state.fields?.password}
        </p>
      </div>

      <Turnstile siteKey={captchaKey} lang={lang} />

      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-lg bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-strong disabled:opacity-60"
      >
        {pending ? labels.loading : labels.submit}
      </button>
    </form>
  );
}
