"use client";

import { MessageCircle, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

const copy = {
  ar: {
    open: "المساعدة",
    close: "إغلاق",
    title: "مركز المساعدة",
    status: "الدعم المباشر مش متاح حاليًا",
    body: "مفيش حد على الشات دلوقتي. ابعتلنا على الإيميل واحنا هنرد عليك في أقرب وقت.",
    noMail: "ابعتلنا على إيميل الدعم الموضّح في صفحة الشروط والخصوصية.",
    send: "ابعت إيميل للدعم",
    subject: "طلب مساعدة - packetandpixel",
    tipTitle: "تقدر تلاقي حلك بسرعة:",
    forgot: "نسيت كلمة السر؟",
    legal: "سياسة الاسترجاع",
  },
  en: {
    open: "Help",
    close: "Close",
    title: "Help center",
    status: "Live chat is not available right now",
    body: "Nobody is on chat at the moment. Email us and we will reply as soon as we can.",
    noMail: "Email us at the support address listed on the Terms and Privacy pages.",
    send: "Email support",
    subject: "Help request - packetandpixel",
    tipTitle: "You may find the answer faster here:",
    forgot: "Forgot your password?",
    legal: "Refund policy",
  },
} as const;

export function SupportChat({ lang, email }: { lang: "ar" | "en"; email: string }) {
  const t = copy[lang];
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="fixed bottom-4 end-4 z-40 print:hidden sm:bottom-6 sm:end-6">
      {open && (
        <section
          id={panelId}
          role="dialog"
          aria-label={t.title}
          className="mb-3 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface shadow-card"
        >
          <header className="flex items-center justify-between bg-brand px-4 py-3 text-on-brand">
            <h2 className="font-semibold">{t.title}</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label={t.close} className="rounded-md p-1 hover:bg-black/10">
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          <div className="space-y-4 p-4">
            <div className="rounded-xl rounded-ss-sm bg-surface-2 px-4 py-3 text-sm leading-relaxed">
              <p className="font-semibold">{t.status}</p>
              <p className="mt-1 text-muted">{t.body}</p>
            </div>
            {email ? (
              <a
                href={`mailto:${email}?subject=${encodeURIComponent(t.subject)}`}
                className="flex h-11 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-strong"
              >
                {t.send}
              </a>
            ) : (
              <p className="text-sm text-muted">{t.noMail}</p>
            )}
            {email && (
              <p className="ltr break-all text-center text-sm text-muted" data-testid="support-email">
                {email}
              </p>
            )}
            <div className="border-t border-line pt-3 text-sm">
              <p className="text-muted">{t.tipTitle}</p>
              <ul className="mt-2 space-y-1">
                <li>
                  <Link href={`/${lang}/forgot`} className="text-accent underline underline-offset-4">
                    {t.forgot}
                  </Link>
                </li>
                <li>
                  <Link href={`/${lang}/legal/refund`} className="text-accent underline underline-offset-4">
                    {t.legal}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t.open}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="ms-auto flex h-14 items-center gap-2 rounded-full bg-brand px-5 font-semibold text-on-brand shadow-card transition-colors hover:bg-brand-strong"
      >
        <MessageCircle size={22} aria-hidden="true" />
        <span className="hidden sm:inline">{t.open}</span>
      </button>
    </div>
  );
}
