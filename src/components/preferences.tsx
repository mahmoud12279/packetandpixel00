"use client";

import { Moon, Sun } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";

const YEAR = 60 * 60 * 24 * 365;

export function ThemeToggle({
  theme,
  label,
}: {
  theme: "dark" | "light";
  label: string;
}) {
  const [current, setCurrent] = useState(theme);

  function toggle() {
    const next = current === "dark" ? "light" : "dark";
    setCurrent(next);
    document.documentElement.dataset.theme = next;
    document.cookie = `pp_theme=${next}; path=/; max-age=${YEAR}; samesite=lax`;
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="grid size-10 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-text"
    >
      {current === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function LangSwitch({ lang, label }: { lang: "ar" | "en"; label: string }) {
  const pathname = usePathname();
  const target = lang === "ar" ? "en" : "ar";
  const rest = pathname.replace(/^\/(ar|en)/, "");

  return (
    <a
      href={`/${target}${rest}`}
      hrefLang={target}
      lang={target}
      aria-label={label}
      onClick={() => {
        document.cookie = `pp_lang=${target}; path=/; max-age=${YEAR}; samesite=lax`;
      }}
      className="grid h-10 min-w-10 place-items-center rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-text"
    >
      {target === "ar" ? "عربي" : "EN"}
    </a>
  );
}
