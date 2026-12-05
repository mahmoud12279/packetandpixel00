import { ar } from "@/dictionaries/ar";
import { en, type Dict } from "@/dictionaries/en";

export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";

export const hasLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value);

const dictionaries: Record<Locale, Dict> = { ar, en };

export const getDictionary = (locale: Locale): Dict => dictionaries[locale];

export const dirOf = (locale: Locale) => (locale === "ar" ? "rtl" : "ltr");

export const otherLocale = (locale: Locale): Locale =>
  locale === "ar" ? "en" : "ar";

/** Pick the Arabic or English variant of a bilingual database column. */
export function pick<T extends Record<string, unknown>>(
  row: T,
  field: string,
  locale: Locale,
): string {
  const suffix = locale === "ar" ? "Ar" : "En";
  const primary = row[`${field}${suffix}`] as string | undefined;
  if (primary && primary.trim()) return primary;
  const fallback = row[`${field}${locale === "ar" ? "En" : "Ar"}`] as
    | string
    | undefined;
  return fallback ?? "";
}

const arabicDigits = "٠١٢٣٤٥٦٧٨٩";

/** Format a number with Arabic-Indic digits when the locale is Arabic. */
export function num(value: number, locale: Locale): string {
  const text = String(value);
  if (locale !== "ar") return text;
  return text.replace(/\d/g, (d) => arabicDigits[Number(d)]);
}

export function formatDate(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

export function formatDuration(totalMinutes: number, locale: Locale): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (locale === "ar") {
    if (h && m) return `${num(h, locale)} س ${num(m, locale)} د`;
    if (h) return `${num(h, locale)} س`;
    return `${num(m, locale)} د`;
  }
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

/** Format a price stored in piasters as Egyptian pounds. */
export function formatMoney(cents: number, locale: Locale): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", {
    style: "currency",
    currency: "EGP",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
