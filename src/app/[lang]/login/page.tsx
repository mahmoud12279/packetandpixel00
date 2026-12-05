import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { loginAction } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { account } from "@/lib/account-i18n";
import { getUser } from "@/lib/auth";
import { turnstileSiteKey } from "@/lib/turnstile";
import { getDictionary, hasLocale } from "@/lib/i18n";

export default async function LoginPage({
  params,
  searchParams,
}: PageProps<"/[lang]/login">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { next } = await searchParams;
  if (await getUser()) redirect(`/${lang}/dashboard`);

  const t = getDictionary(lang);
  const nextPath = typeof next === "string" ? next : undefined;

  return (
    <div className="mx-auto grid max-w-md px-4 py-14 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight">{t.auth.loginTitle}</h1>
      <p className="mt-2 text-muted">{t.auth.loginBody}</p>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <AuthForm
          mode="login"
          action={loginAction}
          lang={lang}
          next={nextPath}
          captchaKey={turnstileSiteKey()}
          labels={{
            name: t.auth.name,
            email: t.auth.email,
            password: t.auth.password,
            passwordHint: t.auth.passwordHint,
            submit: t.auth.submitLogin,
            loading: t.common.loading,
          }}
        />
      </div>
      <p className="mt-6 text-center text-sm">
        <Link href={`/${lang}/forgot`} className="font-medium text-accent underline underline-offset-4">
          {account(lang).forgotLink}
        </Link>
      </p>
      <p className="mt-3 text-center text-sm text-muted">
        {t.auth.noAccount}{" "}
        <Link
          href={`/${lang}/register`}
          className="font-medium text-accent underline underline-offset-4"
        >
          {t.nav.register}
        </Link>
      </p>
    </div>
  );
}
