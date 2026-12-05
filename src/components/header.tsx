import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import type { Dict } from "@/dictionaries/en";
import { account } from "@/lib/account-i18n";
import type { Locale } from "@/lib/i18n";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { LangSwitch, ThemeToggle } from "./preferences";

type Props = {
  lang: Locale;
  t: Dict;
  theme: "dark" | "light";
  user: { name: string; role: "student" | "admin" } | null;
};

export function Header({ lang, t, theme, user }: Props) {
  const links = [
    { href: `/${lang}`, label: t.nav.home },
    { href: `/${lang}/courses`, label: t.nav.courses },
    ...(user ? [{ href: `/${lang}/dashboard`, label: t.nav.dashboard }] : []),
    ...(user ? [{ href: `/${lang}/account`, label: account(lang).navAccount }] : []),
    ...(user?.role === "admin" ? [{ href: `/${lang}/admin`, label: t.nav.admin }] : []),
  ];

  const authArea = user ? (
    <form action={logoutAction}>
      <input type="hidden" name="lang" value={lang} />
      <button
        type="submit"
        className="rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:text-text"
      >
        {t.nav.logout}
      </button>
    </form>
  ) : (
    <>
      <Link
        href={`/${lang}/login`}
        className="rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:text-text"
      >
        {t.nav.login}
      </Link>
      <Link
        href={`/${lang}/register`}
        className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-strong"
      >
        {t.nav.register}
      </Link>
    </>
  );

  return (
    <header className="no-print sticky top-0 z-40 border-b border-line">
      {/* The blur lives on its own layer: backdrop-filter on the header would make the mobile menu (position: fixed) size itself to the 64px header. */}
      <div className="absolute inset-0 -z-10 bg-bg/85 backdrop-blur" aria-hidden />
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo lang={lang} />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-text"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-1 md:flex">
          <LangSwitch lang={lang} label={t.common.language} />
          <ThemeToggle theme={theme} label={t.common.theme} />
          <span className="mx-1 h-5 w-px bg-line" aria-hidden />
          {authArea}
        </div>

        <MobileMenu
          label={t.common.menu}
          closeLabel={t.common.close}
          lang={lang}
        >
          <nav className="flex flex-col" aria-label="Main">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="border-b border-line py-4 text-lg"
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-6 flex items-center gap-2">
            <LangSwitch lang={lang} label={t.common.language} />
            <ThemeToggle theme={theme} label={t.common.theme} />
          </div>
          <div className="mt-6 flex flex-col gap-2 [&_a]:py-3 [&_a]:text-center [&_button]:w-full [&_button]:py-3 [&_form]:w-full">
            {authArea}
          </div>
        </MobileMenu>
      </div>
    </header>
  );
}
