import Link from "next/link";
import { cookies } from "next/headers";
import { getDictionary, hasLocale } from "@/lib/i18n";

export default async function NotFound() {
  const saved = (await cookies()).get("pp_lang")?.value ?? "ar";
  const lang = hasLocale(saved) ? saved : "ar";
  const t = getDictionary(lang);

  return (
    <div className="mx-auto max-w-md px-4 py-28 text-center">
      <p className="ltr font-mono text-6xl font-bold text-brand">404</p>
      <h1 className="mt-4 text-2xl font-bold">{t.errors.notFound}</h1>
      <p className="mt-2 text-muted">{t.errors.notFoundBody}</p>
      <Link
        href={`/${lang}`}
        className="mt-8 inline-flex h-12 items-center rounded-lg bg-brand px-6 font-semibold text-on-brand hover:bg-brand-strong"
      >
        {t.errors.goHome}
      </Link>
    </div>
  );
}
