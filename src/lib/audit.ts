import "server-only";
import { db, schema } from "@/db";
import { clientIp } from "./throttle";

/** Writes a security event. Never throws: logging must not break the action being logged. */
export async function audit(action: string, opts: { userId?: string | null; detail?: string } = {}) {
  try {
    await db.insert(schema.auditLog).values({
      action,
      userId: opts.userId ?? null,
      ip: await clientIp().catch(() => null),
      detail: opts.detail?.slice(0, 300) ?? null,
    });
  } catch (e) {
    console.error("audit failed", e);
  }
}
