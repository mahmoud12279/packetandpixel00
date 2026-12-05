import { notFound } from "next/navigation";
import { EnableTwoFactor, ManageTwoFactor } from "@/components/two-factor-forms";
import { signOutEverywhereAction } from "@/app/actions/security";
import { sec } from "@/lib/security-i18n";
import { NameForm, PasswordForm } from "@/components/account-forms";
import { account } from "@/lib/account-i18n";
import { requireUser } from "@/lib/auth";
import { promoText } from "@/lib/promo-i18n";
import { getDictionary, hasLocale } from "@/lib/i18n";

export default async function AccountPage({ params, searchParams }: PageProps<"/[lang]/account">) {
  const { lang } = await params;
  const { need2fa } = await searchParams;
  if (!hasLocale(lang)) notFound();
  const user = await requireUser(lang, `/${lang}/account`);
  const t = getDictionary(lang);
  const a = account(lang);
  const m = sec(lang);

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{a.accountTitle}</h1>
      <section className="mt-8 rounded-2xl border border-brand/60 bg-surface p-6 shadow-card sm:p-8">
        <p className="text-sm text-muted">{promoText(lang).studentId}</p>
        <p className="ltr mt-1 font-mono text-2xl font-semibold tracking-wider" data-testid="student-id">{user.publicId}</p>
        <p className="mt-2 text-sm text-muted">{promoText(lang).studentIdHint}</p>
      </section>
      <section className="mt-6 rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <h2 className="mb-5 text-lg font-semibold">{a.profile}</h2>
        <NameForm
          lang={lang}
          name={user.name}
          email={user.email}
          labels={{ name: a.fullName, email: a.emailReadonly, save: a.saveName, loading: t.common.loading }}
        />
      </section>
      <section className="mt-6 rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <h2 className="mb-5 text-lg font-semibold">{a.passwordSection}</h2>
        <PasswordForm
          lang={lang}
          labels={{
            current: a.currentPassword,
            password: a.newPassword,
            confirm: a.confirmPassword,
            save: a.savePassword,
            loading: t.common.loading,
          }}
        />
      </section>
      <section className="mt-6 rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <h2 className="text-lg font-semibold">{m.twoFaTitle}</h2>
        {need2fa && (
          <p role="alert" className="mt-3 rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">
            {m.needTwoFactor}
          </p>
        )}
        <p className="mb-5 mt-2 text-sm text-muted" data-testid="2fa-status">
          {user.totpSecret ? m.twoFaOnBody : m.twoFaOffBody}
        </p>
        {user.totpSecret ? <ManageTwoFactor lang={lang} /> : <EnableTwoFactor lang={lang} />}
      </section>
      <section className="mt-6 rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <h2 className="text-lg font-semibold">{m.signOutAll}</h2>
        <p className="mb-5 mt-2 text-sm text-muted">{m.signOutAllBody}</p>
        <form action={signOutEverywhereAction}>
          <input type="hidden" name="lang" value={lang} />
          <button type="submit" className="h-11 rounded-lg border border-bad/50 px-6 font-semibold text-bad transition-colors hover:bg-bad/10">
            {m.signOutAll}
          </button>
        </form>
      </section>
    </div>
  );
}
