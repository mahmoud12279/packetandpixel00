import "server-only";
import { clientIp } from "./throttle";

/** CAPTCHA is on only when both Cloudflare Turnstile keys are set. Without them nothing changes. */
export const turnstileSiteKey = () => (turnstileEnabled() ? process.env.TURNSTILE_SITE_KEY! : "");
export const turnstileEnabled = () => !!(process.env.TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY);

const VERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Asks Cloudflare whether the widget token is genuine. Fails closed: no token, or no answer, means no. */
export async function verifyTurnstile(token: FormDataEntryValue | null): Promise<boolean> {
  if (!turnstileEnabled()) return true;
  const value = typeof token === "string" ? token : "";
  if (!value || value.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: value });
    const ip = await clientIp();
    if (ip !== "direct") body.set("remoteip", ip);
    const res = await fetch(process.env.TURNSTILE_VERIFY_URL ?? VERIFY, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
