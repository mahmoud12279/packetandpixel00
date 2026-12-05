import "server-only";

export type Provider = "paymob" | "kashier" | "manual";

export const siteUrl = () =>
  (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const paymobEnabled = () =>
  !!(
    process.env.PAYMOB_SECRET_KEY &&
    process.env.PAYMOB_PUBLIC_KEY &&
    process.env.PAYMOB_INTEGRATION_IDS &&
    process.env.PAYMOB_HMAC_SECRET
  );

export const kashierEnabled = () =>
  !!(
    process.env.KASHIER_MERCHANT_ID &&
    process.env.KASHIER_SECRET_KEY &&
    process.env.KASHIER_API_KEY
  );

export const manualEnabled = () =>
  !!(process.env.MANUAL_INSTAPAY_ADDRESS || process.env.MANUAL_WALLET_NUMBER);

export function enabledProviders(): Provider[] {
  const list: Provider[] = [];
  if (paymobEnabled()) list.push("paymob");
  if (kashierEnabled()) list.push("kashier");
  if (manualEnabled()) list.push("manual");
  return list;
}

export const manualAccounts = () => ({
  instapay: process.env.MANUAL_INSTAPAY_ADDRESS ?? "",
  wallet: process.env.MANUAL_WALLET_NUMBER ?? "",
});

/** Egyptian mobile numbers: 01 + 0/1/2/5 + 8 digits. */
export const isEgyptianMobile = (value: string) => /^01[0125][0-9]{8}$/.test(value);
