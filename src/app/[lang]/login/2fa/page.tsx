import { notFound, redirect } from "next/navigation";
import { LoginCodeForm } from "@/components/two-factor-forms";
import { hasLocale } from "@/lib/i18n";
import { sec } from "@/lib/security-i18n";
import { readPending } from "@/lib/session";

export default async function TwoFactorLoginPage({ params }: PageProps<"/[lang]/login/2fa">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  if (!(await readPending())) redirect(`/${lang}/login`);
  const m = sec(lang);
  return (
    <div className="mx-auto grid max-w-md px-4 py-14 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight">{m.loginTitle}</h1>
      <p className="mt-2 text-muted">{m.loginBody}</p>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <LoginCodeForm lang={lang} />
      </div>
    </div>
  );
}
