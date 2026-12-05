"use client";

import { useEffect, useRef } from "react";

type Api = {
  render: (el: HTMLElement, opts: { sitekey: string; theme?: string; language?: string }) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};
declare global {
  interface Window {
    turnstile?: Api;
  }
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/**
 * Cloudflare Turnstile widget. It adds a hidden "cf-turnstile-response" field to the surrounding form.
 * The script is added from code (not the HTML), which the page's CSP allows through 'strict-dynamic'.
 * React clears the form after each submit, so the widget is reset to hand out a fresh token.
 */
export function Turnstile({ siteKey, lang }: { siteKey: string; lang: string }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!siteKey || !box.current) return;
    const el = box.current;
    let id: string | undefined;
    let cancelled = false;

    const draw = () => {
      if (cancelled || !window.turnstile || id !== undefined) return;
      id = window.turnstile.render(el, { sitekey: siteKey, theme: "auto", language: lang });
    };

    if (window.turnstile) draw();
    else {
      let s = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
      if (!s) {
        s = document.createElement("script");
        s.src = SRC;
        s.async = true;
        document.head.appendChild(s);
      }
      s.addEventListener("load", draw);
    }

    const form = el.closest("form");
    const onReset = () => window.turnstile?.reset(id);
    form?.addEventListener("reset", onReset);
    return () => {
      cancelled = true;
      form?.removeEventListener("reset", onReset);
      if (id !== undefined) window.turnstile?.remove(id);
    };
  }, [siteKey, lang]);

  if (!siteKey) return null;
  return <div ref={box} className="min-h-[65px]" data-testid="turnstile" />;
}
