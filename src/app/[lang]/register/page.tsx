import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { registerAction } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { getUser } from "@/lib/auth";
import { turnstileSiteKey } from "@/lib/turnstile";
import { getDictionary, hasLocale } from "@/lib/i18n";

export default async function RegisterPage({
  params,
  searchParams,
}: PageProps<"/[lang]/register">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { next } = await searchParams;
  if (await getUser()) redirect(`/${lang}/dashboard`);

  const t = getDictionary(lang);
  const nextPath = typeof next === "string" ? next : undefined;

  return (
    <div className="mx-auto grid max-w-md px-4 py-14 sm:py-20">
      <h1 className="text-3xl font-semibold tracking-tight">{t.auth.registerTitle}</h1>
      <p className="mt-2 text-muted">{t.auth.registerBody}</p>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <AuthForm
          mode="register"
          action={registerAction}
          lang={lang}
          next={nextPath}
          captchaKey={turnstileSiteKey()}
          labels={{
            name: t.auth.name,
            email: t.auth.email,
            password: t.auth.password,
            passwordHint: t.auth.passwordHint,
            submit: t.auth.submitRegister,
            loading: t.common.loading,
          }}
        />
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        {t.auth.haveAccount}{" "}
        <Link
          href={`/${lang}/login`}
          className="font-medium text-accent underline underline-offset-4"
        >
          {t.nav.login}
        </Link>
      </p>
    </div>
  );
}
