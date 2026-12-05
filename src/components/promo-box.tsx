"use client";

import { useState, useTransition } from "react";
import { previewPromoAction, type PreviewState } from "@/app/actions/promos";
import { formatMoney, type Locale } from "@/lib/i18n";

type Labels = {
  promoLabel: string;
  apply: string;
  removeCode: string;
  price: string;
  discount: string;
  total: string;
  free: string;
};

/**
 * Price breakdown plus the promo code field for the checkout page. The hidden `promo` input is tied to the
 * checkout form by id, so the code travels with it. The server checks the code again when the order is created.
 */
export function PromoBox({
  lang,
  courseId,
  priceCents,
  labels,
}: {
  lang: Locale;
  courseId: string;
  priceCents: number;
  labels: Labels;
}) {
  const [code, setCode] = useState("");
  const [state, setState] = useState<PreviewState | null>(null);
  const [pending, start] = useTransition();
  const applied = state?.ok ? state : null;
  const total = applied ? (applied.finalCents ?? priceCents) : priceCents;

  function apply() {
    if (!code.trim()) return;
    start(async () => setState(await previewPromoAction(courseId, code, lang)));
  }

  return (
    <div className="mt-4">
      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted">{labels.price}</dt>
          <dd>{formatMoney(priceCents, lang)}</dd>
        </div>
        {applied && (
          <div className="flex justify-between gap-3 text-ok">
            <dt>{labels.discount}</dt>
            <dd data-testid="discount">-{formatMoney(applied.discountCents ?? 0, lang)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3 border-t border-line pt-2 text-lg font-bold">
          <dt>{labels.total}</dt>
          <dd data-testid="total">{total === 0 ? labels.free : formatMoney(total, lang)}</dd>
        </div>
      </dl>

      <div className="mt-5">
        <label htmlFor="promo-input" className="text-sm font-medium">
          {labels.promoLabel}
        </label>
        {applied ? (
          <div className="mt-1.5 flex items-center justify-between gap-3 rounded-lg border border-ok/40 bg-ok/10 px-3 py-2 text-sm">
            <span className="ltr font-mono font-semibold">{applied.code}</span>
            <button
              type="button"
              onClick={() => {
                setState(null);
                setCode("");
              }}
              className="text-muted underline underline-offset-4 hover:text-text"
            >
              {labels.removeCode}
            </button>
          </div>
        ) : (
          <div className="mt-1.5 flex gap-2">
            <input
              id="promo-input"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                // Enter here must apply the code, not submit the payment form.
                if (e.key === "Enter") {
                  e.preventDefault();
                  apply();
                }
              }}
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 text-start font-mono text-sm uppercase focus:border-brand focus:outline-none"
            />
            <button
              type="button"
              onClick={apply}
              disabled={pending || !code.trim()}
              className="h-11 shrink-0 rounded-lg border border-line px-4 text-sm font-semibold hover:border-brand disabled:opacity-60"
            >
              {labels.apply}
            </button>
          </div>
        )}
        {state && !state.ok && (
          <p role="alert" className="mt-2 text-sm text-bad">
            {state.message}
          </p>
        )}
        {applied && (
          <p role="status" className="mt-2 text-sm text-ok">
            {applied.message}
          </p>
        )}
        <input type="hidden" name="promo" form="checkout-form" value={applied?.code ?? ""} />
      </div>
    </div>
  );
}
