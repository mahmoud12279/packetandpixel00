import { ArrowLeft, ArrowRight, BookOpenCheck, Award, MonitorPlay } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseCard } from "@/components/course-card";
import { listPublishedCourses } from "@/lib/courses";
import { getDictionary, hasLocale } from "@/lib/i18n";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  const featured = await listPublishedCourses({ limit: 3 });
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;

  const packet = [
    { label: t.home.packetSrc, value: "10.0.0.7", hot: false },
    { label: t.home.packetDst, value: "203.0.113.5", hot: false },
    { label: t.home.packetPort, value: "443", hot: false },
    { label: t.home.packetPayload, value: "0x50 0x50", hot: true },
  ];

  const stepIcons = [MonitorPlay, BookOpenCheck, Award];

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="pixel-field pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div>
            <h1 className="text-4xl font-bold leading-[1.2] tracking-tight sm:text-5xl lg:text-6xl">
              {t.home.heroTitle}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted">{t.home.heroBody}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                href={`/${lang}/courses`}
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-brand px-6 font-semibold text-on-brand transition-colors hover:bg-brand-strong"
              >
                {t.home.heroPrimary}
                <Arrow size={18} aria-hidden />
              </Link>
              <Link
                href={`/${lang}/register`}
                className="inline-flex h-12 items-center rounded-lg border border-line px-6 font-medium transition-colors hover:border-brand"
              >
                {t.home.heroSecondary}
              </Link>
            </div>
          </div>

          {/* A packet header: the content of the academy is literally what it teaches you to read. */}
          <div className="ltr" aria-hidden>
            <div className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
              <div className="mb-3 flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-line" />
                <span className="size-2.5 rounded-full bg-line" />
                <span className="size-2.5 rounded-full bg-brand" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {packet.map((cell) => (
                  <div
                    key={cell.label}
                    data-hot={cell.hot}
                    className={`packet-cell rounded-lg border border-line bg-surface-2 p-3 sm:p-4 ${cell.hot ? "col-span-2" : ""}`}
                  >
                    <div className="text-xs opacity-70">{cell.label}</div>
                    <div className="mt-1 font-mono text-base font-medium sm:text-lg">
                      {cell.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <h2 className="text-2xl font-semibold sm:text-3xl">{t.home.tracksTitle}</h2>
        <p className="mt-2 max-w-2xl text-muted">{t.home.tracksBody}</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(["fundamentals", "networking", "defensive", "offensive", "web"] as const).map(
            (k) => (
              <Link
                key={k}
                href={`/${lang}/courses?track=${k}`}
                className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-brand"
              >
                <h3 className="text-lg font-semibold">{t.tracks[k]}</h3>
                <p className="mt-1.5 text-sm text-muted">{t.trackBlurbs[k]}</p>
              </Link>
            ),
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-semibold sm:text-3xl">{t.home.featuredTitle}</h2>
          {featured.length > 0 && (
            <Link
              href={`/${lang}/courses`}
              className="shrink-0 text-sm font-medium text-accent underline underline-offset-4"
            >
              {t.home.allCourses}
            </Link>
          )}
        </div>
        {featured.length === 0 ? (
          <p className="mt-8 rounded-xl border border-dashed border-line p-8 text-center text-muted">
            {t.home.featuredEmpty}
          </p>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((c) => (
              <CourseCard key={c.id} course={c} lang={lang} t={t} />
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
        <h2 className="text-2xl font-semibold sm:text-3xl">{t.home.processTitle}</h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-3">
          {t.home.steps.map((s, i) => {
            const Icon = stepIcons[i];
            return (
              <li key={s.title} className="rounded-2xl border border-line bg-surface p-6">
                <Icon className="text-brand" size={26} aria-hidden />
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted">{s.body}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
        <div className="rounded-3xl bg-brand px-6 py-12 text-on-brand sm:px-12">
          <h2 className="max-w-xl text-3xl font-bold leading-tight">{t.home.ctaTitle}</h2>
          <p className="mt-3 opacity-80">{t.home.ctaBody}</p>
          <Link
            href={`/${lang}/register`}
            className="mt-7 inline-flex h-12 items-center rounded-lg bg-on-brand px-6 font-semibold text-brand transition-opacity hover:opacity-90"
          >
            {t.nav.register}
          </Link>
        </div>
      </section>
    </>
  );
}
