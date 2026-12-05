import { notFound, redirect } from "next/navigation";
import { ForgotForm } from "@/components/reset-forms";
import { account } from "@/lib/account-i18n";
import { getUser } from "@/lib/auth";
import { turnstileSiteKey } from "@/lib/turnstile";
import { getDictionary, hasLocale } from "@/lib/i18n";

export default async function ForgotPage({ params }: PageProps<"/[lang]/forgot">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  if (await getUser()) redirect(`/${lang}/dashboard`);
  const t = getDictionary(lang);
  const a = account(lang);
  return (
    <div className="mx-auto grid max-w-md px-4 py-14 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight">{a.forgotTitle}</h1>
      <p className="mt-2 text-muted">{a.forgotBody}</p>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <ForgotForm
          lang={lang}
          captchaKey={turnstileSiteKey()}
          labels={{
            email: t.auth.email,
            send: a.sendLink,
            loading: t.common.loading,
            sentTitle: a.sentTitle,
            sentBody: a.sentBody,
            back: a.backToLogin,
            code: a.codeLabel,
            password: a.newPassword,
            confirm: a.confirmPassword,
            save: a.savePassword,
            doneTitle: a.doneTitle,
            doneBody: a.doneBody,
            login: t.nav.login,
          }}
        />
      </div>
    </div>
  );
}
