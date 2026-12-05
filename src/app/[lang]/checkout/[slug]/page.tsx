import { Landmark, Smartphone, Wallet } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { startCheckoutAction } from "@/app/actions/checkout";
import { CourseCover } from "@/components/course-card";
import { needsVerification } from "@/lib/email-verify";
import { requireUser } from "@/lib/auth";
import { getCourseBySlug, isEnrolled } from "@/lib/courses";
import { PromoBox } from "@/components/promo-box";
import { getDictionary, hasLocale, pick } from "@/lib/i18n";
import { promoText } from "@/lib/promo-i18n";
import { enabledProviders, type Provider } from "@/lib/payments/config";

export const metadata = { robots: { index: false } };

const icons: Record<Provider, typeof Wallet> = {
  paymob: Smartphone,
  kashier: Wallet,
  manual: Landmark,
};

export default async function CheckoutPage({
  params,
  searchParams,
}: PageProps<"/[lang]/checkout/[slug]">) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const error = Array.isArray(sp.error) ? sp.error[0] : sp.error;

  const user = await requireUser(lang, `/${lang}/checkout/${slug}`);
  if (needsVerification(user)) redirect(`/${lang}/verify-email?next=${encodeURIComponent(`/${lang}/checkout/${slug}`)}`);
  const course = await getCourseBySlug(slug);
  if (!course || !course.published) notFound();
  if (course.priceCents <= 0 || (await isEnrolled(user.id, course.id))) {
    redirect(`/${lang}/courses/${slug}`);
  }

  const t = getDictionary(lang);
  const providers = enabledProviders();
  const errorText =
    error === "phone"
      ? t.pay.phoneInvalid
      : error === "provider"
        ? t.pay.providerError
        : error === "method"
          ? t.pay.noMethods
          : error?.startsWith("promo_")
            ? (promoText(lang).errors[error.slice(6)] ?? promoText(lang).errors.invalid)
            : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold">{t.pay.checkoutTitle}</h1>

      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_300px]">
        <div>
          {errorText && (
            <p
              role="alert"
              className="mb-5 rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad"
            >
              {errorText}
            </p>
          )}

          {providers.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">
              {t.pay.noMethods}
            </p>
          ) : (
            <form id="checkout-form" action={startCheckoutAction} className="space-y-6">
              <input type="hidden" name="lang" value={lang} />
              <input type="hidden" name="courseId" value={course.id} />

              <fieldset>
                <legend className="text-lg font-semibold">{t.pay.choose}</legend>
                <div className="mt-4 space-y-3">
                  {providers.map((p, i) => {
                    const Icon = icons[p];
                    return (
                      <label
                        key={p}
                        className="flex cursor-pointer items-start gap-4 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-surface-2"
                      >
                        <input
                          type="radio"
                          name="provider"
                          value={p}
                          defaultChecked={i === 0}
                          className="mt-1.5 size-4 accent-[var(--yellow)]"
                        />
                        <Icon size={22} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                        <span>
                          <span className="block font-semibold">{t.pay.methods[p].title}</span>
                          <span className="mt-0.5 block text-sm text-muted">
                            {t.pay.methods[p].body}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label htmlFor="phone" className="text-sm font-medium">
                  {t.pay.phone}
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  autoComplete="tel"
                  placeholder="01012345678"
                  className="mt-1.5 h-12 w-full rounded-lg border border-line bg-surface px-4 text-start focus:border-brand focus:outline-none"
                />
                <p className="mt-1.5 text-sm text-muted">{t.pay.phoneHint}</p>
              </div>

              <button
                type="submit"
                className="h-12 w-full rounded-lg bg-brand font-semibold text-on-brand hover:bg-brand-strong sm:w-auto sm:px-10"
              >
                {t.pay.continuePay}
              </button>
            </form>
          )}
        </div>

        <aside className="md:sticky md:top-24 md:self-start">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <CourseCover track={course.track} coverFileId={course.coverFileId} />
            <div className="p-5">
              <p className="text-sm text-muted">{t.pay.summary}</p>
              <p className="mt-1 font-semibold leading-snug">{pick(course, "title", lang)}</p>
              <PromoBox
                lang={lang}
                courseId={course.id}
                priceCents={course.priceCents}
                labels={{
                  promoLabel: promoText(lang).promoLabel,
                  apply: promoText(lang).apply,
                  removeCode: promoText(lang).removeCode,
                  price: promoText(lang).price,
                  discount: promoText(lang).discount,
                  total: promoText(lang).total,
                  free: promoText(lang).free,
                }}
              />
              <Link
                href={`/${lang}/courses/${course.slug}`}
                className="mt-4 inline-block text-sm text-muted underline underline-offset-4 hover:text-text"
              >
                {t.common.back}
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
