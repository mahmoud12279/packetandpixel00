"use client";

import { useActionState, useState } from "react";
import { createPromoAction, type PromoFormState } from "@/app/actions/promos";
import type { Locale } from "@/lib/i18n";
import { promoText } from "@/lib/promo-i18n";

const field =
  "mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base focus:border-brand focus:outline-none";

function randomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => alphabet[b % 32]).join("");
}

export function PromoForm({ lang, courses }: { lang: Locale; courses: { id: string; title: string }[] }) {
  // Looked up here, not passed from the server page: the texts include functions, which cannot cross to the client.
  const p = promoText(lang);
  const [state, action, pending] = useActionState<PromoFormState, FormData>(createPromoAction, {});
  const [kind, setKind] = useState<"percent" | "fixed">("percent");
  const [code, setCode] = useState("");
  // After a code is created, empty the code box too (its state lives above the keyed form).
  const [seen, setSeen] = useState<string | undefined>(undefined);
  if (state.created !== seen) {
    setSeen(state.created);
    if (state.created) setCode("");
  }

  return (
    // A new key after each successful create clears the fields for the next code.
    <form key={state.created ?? "new"} action={action} className="grid gap-5 sm:grid-cols-2">
      <input type="hidden" name="lang" value={lang} />
      {state.error && (
        <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad sm:col-span-2">
          {state.error}
        </p>
      )}
      {state.created && (
        <p role="status" className="rounded-lg border border-ok/40 bg-ok/10 px-4 py-3 text-sm text-ok sm:col-span-2">
          {p.created(state.created)}
        </p>
      )}

      <div className="sm:col-span-2">
        <label htmlFor="code" className="text-sm font-medium">{p.code}</label>
        <div className="flex gap-2">
          <input
            id="code"
            name="code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            dir="ltr"
            maxLength={24}
            autoComplete="off"
            className={`${field} text-start font-mono uppercase`}
          />
          <button
            type="button"
            onClick={() => setCode(randomCode())}
            className="mt-1.5 h-11 shrink-0 rounded-lg border border-line px-4 text-sm font-semibold hover:border-brand"
          >
            {p.generate}
          </button>
        </div>
        <p className="mt-1.5 text-sm text-muted">{p.codeHint}</p>
      </div>

      <div>
        <label htmlFor="kind" className="text-sm font-medium">{p.kind}</label>
        <select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value as "percent" | "fixed")} className={field}>
          <option value="percent">{p.percent}</option>
          <option value="fixed">{p.fixed}</option>
        </select>
      </div>
      <div>
        <label htmlFor="value" className="text-sm font-medium">{p.value}</label>
        <input
          id="value"
          name="value"
          type="number"
          inputMode="decimal"
          min={1}
          max={kind === "percent" ? 100 : undefined}
          step={kind === "percent" ? 1 : "any"}
          required
          dir="ltr"
          className={`${field} text-start`}
        />
      </div>

      <div>
        <label htmlFor="maxUses" className="text-sm font-medium">{p.maxUses}</label>
        <input id="maxUses" name="maxUses" type="number" min={1} dir="ltr" className={`${field} text-start`} />
        <p className="mt-1.5 text-sm text-muted">{p.maxUsesHint}</p>
      </div>
      <div>
        <label htmlFor="perUser" className="text-sm font-medium">{p.perUser}</label>
        <input id="perUser" name="perUser" type="number" min={1} defaultValue={1} dir="ltr" className={`${field} text-start`} />
      </div>

      <div>
        <label htmlFor="expires" className="text-sm font-medium">{p.expires}</label>
        <input id="expires" name="expires" type="date" dir="ltr" className={`${field} text-start`} />
        <p className="mt-1.5 text-sm text-muted">{p.expiresHint}</p>
      </div>
      <div>
        <label htmlFor="courseId" className="text-sm font-medium">{p.course}</label>
        <select id="courseId" name="courseId" className={field} defaultValue="">
          <option value="">{p.allCourses}</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
      </div>

      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="h-11 rounded-lg bg-brand px-8 font-semibold text-on-brand hover:bg-brand-strong disabled:opacity-60">
          {p.create}
        </button>
      </div>
    </form>
  );
}
