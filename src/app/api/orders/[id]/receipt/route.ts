import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { deleteFile, putFile } from "@/lib/storage";

const MAX_BYTES = 8 * 1024 * 1024;

/** Identify the file by its first bytes, never by the name or type the browser claims. */
function sniff(bytes: Buffer): { mime: string; ext: string } | null {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { mime: "image/jpeg", ext: "jpg" };
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { mime: "image/png", ext: "png" };
  if (bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP")
    return { mime: "image/webp", ext: "webp" };
  if (bytes.subarray(0, 5).toString("latin1") === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  return null;
}

export async function POST(request: Request, ctx: RouteContext<"/api/orders/[id]/receipt">) {
  const { id } = await ctx.params;
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });

  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
  if (!order || order.userId !== user.id) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (order.provider !== "manual" || order.status === "paid" || order.status === "failed") {
    return NextResponse.json({ error: "not_allowed" }, { status: 409 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "missing_file" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "too_big" }, { status: 413 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return NextResponse.json({ error: "bad_type" }, { status: 415 });

  const key = `receipts/${randomUUID()}.${kind.ext}`;
  await putFile(key, bytes, kind.mime);
  const [row] = await db
    .insert(schema.files)
    .values({ key, originalName: `receipt-${order.id.slice(0, 8)}.${kind.ext}`, mime: kind.mime, size: bytes.length })
    .returning({ id: schema.files.id });

  await db
    .update(schema.orders)
    .set({ receiptFileId: row.id, status: "awaiting_review" })
    .where(eq(schema.orders.id, order.id));

  if (order.receiptFileId) {
    const [old] = await db.select().from(schema.files).where(eq(schema.files.id, order.receiptFileId)).limit(1);
    if (old) {
      await db.delete(schema.files).where(eq(schema.files.id, old.id));
      await deleteFile(old.key);
    }
  }
  return NextResponse.json({ ok: true });
}
