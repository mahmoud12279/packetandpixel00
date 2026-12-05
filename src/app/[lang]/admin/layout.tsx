import { AdminTabs } from "@/components/admin/admin-tabs";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDictionary, hasLocale } from "@/lib/i18n";
import { growth } from "@/lib/growth-i18n";
import { sec } from "@/lib/security-i18n";
import { promoText } from "@/lib/promo-i18n";

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({
  children,
  params,
}: LayoutProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireAdmin(lang);
  const t = getDictionary(lang);

  const tabs = [
    { href: `/${lang}/admin`, label: t.admin.overview, exact: true },
    { href: `/${lang}/admin/courses`, label: t.admin.courses },
    { href: `/${lang}/admin/stats`, label: growth(lang).statsTab },
    { href: `/${lang}/admin/questions`, label: growth(lang).qaTab },
    { href: `/${lang}/admin/orders`, label: t.admin.orders },
    { href: `/${lang}/admin/promos`, label: promoText(lang).tab },
    { href: `/${lang}/admin/students`, label: t.admin.students },
    { href: `/${lang}/admin/security`, label: sec(lang).tab },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="sr-only">{t.admin.title}</h1>
      <AdminTabs tabs={tabs} label={t.admin.title} />
      <div className="mt-8">{children}</div>
    </div>
  );
}
