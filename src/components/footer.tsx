import Link from "next/link";
import type { Dict } from "@/dictionaries/en";
import type { Locale } from "@/lib/i18n";
import { account } from "@/lib/account-i18n";
import { growth } from "@/lib/growth-i18n";
import { legalDocs } from "@/lib/legal";
import { Logo } from "./logo";

export function Footer({ lang, t }: { lang: Locale; t: Dict }) {
  return (
    <footer className="no-print mt-24 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo lang={lang} />
          <p className="mt-4 max-w-xs text-sm text-muted">{t.footer.tagline}</p>
        </div>
        <div>
          <h2 className="text-sm font-semibold">{t.footer.explore}</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <Link className="hover:text-text" href={`/${lang}/courses`}>
                {t.nav.courses}
              </Link>
            </li>
            {(["fundamentals", "offensive", "defensive", "networking", "web"] as const).map(
              (k) => (
                <li key={k}>
                  <Link
                    className="hover:text-text"
                    href={`/${lang}/courses?track=${k}`}
                  >
                    {t.tracks[k]}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold">{t.footer.account}</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <Link className="hover:text-text" href={`/${lang}/login`}>
                {t.nav.login}
              </Link>
            </li>
            <li>
              <Link className="hover:text-text" href={`/${lang}/register`}>
                {t.nav.register}
              </Link>
            </li>
            <li>
              <Link className="hover:text-text" href={`/${lang}/dashboard`}>
                {t.nav.dashboard}
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-muted">
        <nav aria-label={account(lang).legalHeading} className="mb-3 flex flex-wrap justify-center gap-x-5 gap-y-2">
          {legalDocs.map((d) => (
            <Link key={d} className="hover:text-text" href={`/${lang}/legal/${d}`}>
              {account(lang).legalTitle[d]}
            </Link>
          ))}
          <Link className="hover:text-text" href={`/${lang}/verify-certificate`}>
            {growth(lang).vcFooter}
          </Link>
        </nav>
        © {new Date().getFullYear()} packetandpixel. {t.footer.rights}
      </div>
    </footer>
  );
}
