import "server-only";

/**
 * CSRF guard for plain route handlers (server actions already get Next's own Origin check).
 * Browsers always send Origin on cross-site POSTs; a missing or different one is refused.
 */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    const o = new URL(origin);
    if (host && o.host === host) return true;
    const site = process.env.NEXT_PUBLIC_SITE_URL;
    return !!site && o.origin === new URL(site).origin;
  } catch {
    return false;
  }
}

const COMMON = new Set(
  `password password1 password12 password123 password1234 12345678 123456789 1234567890 qwertyui qwerty123 qwertyuiop
  11111111 00000000 abc12345 abcd1234 iloveyou letmein1 welcome1 admin123 admin1234 administrator
  p@ssw0rd p@ssword passw0rd test1234 changeme 987654321 11223344 12341234 123123123 a1234567 a12345678
  asdfghjk asdf1234 zxcvbnm1 football1 monkey123 dragon123 master123 sunshine1 princess1 mohamed123 ahmed123
  egypt123 egypt2020 egypt2024 egypt2025 egypt2026 cairo123 qwerty12 1q2w3e4r 1qaz2wsx 12345qwert`
    .split(/\s+/)
    .filter(Boolean),
);

export type PasswordProblem = "short" | "long" | "common" | "personal" | "simple";

/** Rules: 8+ characters, at most 72 bytes (bcrypt cuts off after that), not a known weak password. */
export function passwordProblem(pw: string, ctx: { email?: string; name?: string } = {}): PasswordProblem | null {
  if (pw.length < 8) return "short";
  if (Buffer.byteLength(pw) > 72) return "long";
  const low = pw.toLowerCase();
  if (COMMON.has(low)) return "common";
  if (/^(.)\1+$/.test(pw)) return "simple";
  if (new Set(low).size < 4) return "simple";
  const local = ctx.email?.split("@")[0]?.toLowerCase();
  if (local && local.length >= 4 && low.includes(local)) return "personal";
  const first = ctx.name?.trim().split(/\s+/)[0]?.toLowerCase();
  if (first && first.length >= 4 && low === first) return "personal";
  return null;
}
