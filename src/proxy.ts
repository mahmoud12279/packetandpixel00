import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const locales = ["ar", "en"];
const defaultLocale = "ar";

function pickLocale(request: NextRequest): string {
  const saved = request.cookies.get("pp_lang")?.value;
  if (saved && locales.includes(saved)) return saved;
  const header = request.headers.get("accept-language")?.toLowerCase() ?? "";
  for (const part of header.split(",")) {
    const code = part.trim().slice(0, 2);
    if (locales.includes(code)) return code;
  }
  return defaultLocale;
}

/** Where files, video and payment pages may come from, read from the same env the app already uses. */
function extraOrigins(): string[] {
  const out: string[] = [];
  for (const v of [process.env.S3_ENDPOINT, process.env.S3_PUBLIC_URL]) {
    try {
      if (v) out.push(new URL(v).origin);
    } catch {}
  }
  return out;
}

/**
 * Content-Security-Policy with a fresh nonce per request: only scripts that carry the nonce run,
 * so an injected <script> or inline handler is blocked even if some page ever echoes unsafe HTML.
 */
function buildCsp(nonce: string): string {
  const dev = process.env.NODE_ENV !== "production";
  const store = extraOrigins().join(" ");
  const captcha = !!(process.env.TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY);
  const pay = "https://accept.paymob.com https://checkout.kashier.io https://payments.kashier.io";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}${captcha ? " https://challenges.cloudflare.com" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${store}`,
    `media-src 'self' blob: ${store}`,
    `frame-src 'self' ${store}${captcha ? " https://challenges.cloudflare.com" : ""}`,
    "font-src 'self' data:",
    `connect-src 'self' ${store}${dev ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    `form-action 'self' ${pay}`,
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);
  const { pathname } = request.nextUrl;
  const hasLocale = locales.some(
    (l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`),
  );

  let response: NextResponse;
  if (hasLocale) {
    // Next reads the nonce from the request's CSP header and stamps it on its own scripts.
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
    response = NextResponse.next({ request: { headers } });
  } else {
    const url = request.nextUrl.clone();
    url.pathname = `/${pickLocale(request)}${pathname === "/" ? "" : pathname}`;
    response = NextResponse.redirect(url);
  }
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Skip Next internals, API routes and any file with an extension (images, fonts, etc.).
  matcher: ["/((?!_next|api|brand|.*\\..*).*)"],
};
