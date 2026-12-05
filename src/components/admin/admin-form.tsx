"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions/admin";

/** Wraps an admin form with pending, error and saved states. Fields are passed as children. */
export function AdminForm({
  action,
  children,
  submitLabel,
  savedLabel,
  loadingLabel,
  className = "",
  disabled = false,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  children: React.ReactNode;
  submitLabel: string;
  savedLabel: string;
  loadingLabel: string;
  className?: string;
  disabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className={`space-y-5 ${className}`}>
      {children}
      <div className="flex flex-wrap items-center gap-4 pt-1">
        <button
          type="submit"
          disabled={pending || disabled}
          className="h-11 rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand-strong disabled:opacity-60"
        >
          {pending ? loadingLabel : submitLabel}
        </button>
        {state.ok && !pending && (
          <span role="status" className="text-sm text-ok">
            {savedLabel}
          </span>
        )}
        {state.error && (
          <span role="alert" className="text-sm text-bad">
            {state.error}
          </span>
        )}
      </div>
    </form>
  );
}

export const inputClass =
  "mt-1.5 w-full rounded-lg border border-line bg-surface px-4 py-2.5 text-base text-text placeholder:text-muted focus:border-brand focus:outline-none";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
    </label>
  );
}
