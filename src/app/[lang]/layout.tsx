import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import "@fontsource/readex-pro/arabic-400.css";
import "@fontsource/readex-pro/arabic-500.css";
import "@fontsource/readex-pro/arabic-600.css";
import "@fontsource/readex-pro/arabic-700.css";
import "@fontsource/readex-pro/latin-400.css";
import "@fontsource/readex-pro/latin-500.css";
import "@fontsource/readex-pro/latin-600.css";
import "@fontsource/readex-pro/latin-700.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "../globals.css";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { SupportChat } from "@/components/support-chat";
import { supportEmail } from "@/lib/legal";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { needsVerification } from "@/lib/email-verify";
import { growth } from "@/lib/growth-i18n";
import { dirOf, getDictionary, hasLocale, locales } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = getDictionary(lang);
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: t.meta.title, template: `%s | ${t.common.appName}` },
    description: t.meta.description,
    icons: { icon: "/brand/logo.webp", apple: "/brand/logo.webp" },
    openGraph: {
      title: t.meta.title,
      description: t.meta.description,
      images: ["/brand/banner.png"],
    },
  };
}

export const viewport = { themeColor: "#0a0a0a" };

export default async function LangLayout({
  children,
  params,
}: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  const jar = await cookies();
  const theme = jar.get("pp_theme")?.value === "light" ? "light" : "dark";
  const user = await getUser();
  const t = getDictionary(lang);

  return (
    <html lang={lang} dir={dirOf(lang)} data-theme={theme}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:rounded-md focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand"
        >
          {t.common.menu}
        </a>
        <Header
          lang={lang}
          t={t}
          theme={theme}
          user={user ? { name: user.name, role: user.role } : null}
        />
        {user && needsVerification(user) && (
          <div role="status" className="no-print border-b border-brand/40 bg-brand/15 px-4 py-2 text-center text-sm">
            {growth(lang).verifyBanner}{" "}
            <Link href={`/${lang}/verify-email`} className="font-semibold underline underline-offset-4">
              {growth(lang).verifyBannerLink}
            </Link>
          </div>
        )}
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer lang={lang} t={t} />
        <SupportChat lang={lang} email={supportEmail()} />
      </body>
    </html>
  );
}
