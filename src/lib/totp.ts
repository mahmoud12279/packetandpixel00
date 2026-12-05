import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function newSecret(): string {
  const bytes = randomBytes(20);
  let bits = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  let out = "";
  for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
}

function decode(secret: string): Buffer {
  let bits = "";
  for (const c of secret.replace(/=+$/, "")) bits += B32.indexOf(c).toString(2).padStart(5, "0");
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

function code(secret: string, counter: number): string {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", decode(secret)).update(buf).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/** RFC 6238 (30 s steps). Accepts one step either side for clock drift. Returns the matched step or null. */
export function verifyTotp(secret: string, input: string, at = Date.now()): number | null {
  const given = input.replace(/\s/g, "");
  if (!/^\d{6}$/.test(given)) return null;
  const step = Math.floor(at / 30000);
  for (const s of [step, step - 1, step + 1]) {
    const want = Buffer.from(code(secret, s));
    if (timingSafeEqual(want, Buffer.from(given))) return s;
  }
  return null;
}

export const otpauthUrl = (secret: string, email: string) =>
  `otpauth://totp/${encodeURIComponent("packetandpixel:" + email)}?secret=${secret}&issuer=packetandpixel&algorithm=SHA1&digits=6&period=30`;

/* The secret is encrypted with a key derived from SESSION_SECRET, so a leaked database alone is not enough. */
function key() {
  const s = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32
    ? process.env.SESSION_SECRET
    : "dev-only-secret-change-me-0123456789abcdef";
  return createHash("sha256").update("totp:" + s).digest();
}

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}

export function open(sealed: string): string | null {
  try {
    const [iv, tag, enc] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = createDecipheriv("aes-256-gcm", key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

const hashCode = (c: string) => createHash("sha256").update(c.replace(/[\s-]/g, "").toUpperCase()).digest("hex");
export { hashCode as hashRecovery };

/** 10 single-use codes like "K7QM-2XPD". Shown once; only hashes are stored. */
export function newRecoveryCodes(): string[] {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 10 }, () => {
    const r = [...randomBytes(8)].map((b) => A[b % 32]).join("");
    return `${r.slice(0, 4)}-${r.slice(4)}`;
  });
}
