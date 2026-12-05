"use client";

import { useActionState } from "react";
import { adminResetLinkAction, type ResetState } from "@/app/actions/password";

export function ResetLinkButton({
  lang,
  userId,
  label,
  hint,
}: {
  lang: string;
  userId: string;
  label: string;
  hint: string;
}) {
  const [state, action, pending] = useActionState<ResetState, FormData>(adminResetLinkAction, {});
  return (
    <div>
      <form action={action}>
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="userId" value={userId} />
        <button type="submit" disabled={pending} className="text-sm font-medium text-accent underline underline-offset-4">
          {label}
        </button>
      </form>
      {state.link && (
        <div className="mt-2 max-w-xs text-start">
          <p className="text-xs text-muted">{hint}</p>
          <input
            readOnly
            dir="ltr"
            value={state.link}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-1 h-9 w-full rounded-lg border border-line bg-bg px-2 text-xs"
          />
        </div>
      )}
      {state.error && <p className="mt-1 text-xs text-bad">{state.error}</p>}
    </div>
  );
}
