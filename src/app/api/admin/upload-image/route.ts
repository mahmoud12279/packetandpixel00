import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getUser, isAdmin } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";
import { putFile } from "@/lib/storage";

const MAX_BYTES = 3 * 1024 * 1024;

function sniff(b: Buffer): { ext: string; mime: string } | null {
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return { ext: "webp", mime: "image/webp" };
  return null;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  const user = await getUser();
  if (!isAdmin(user)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "missing_file" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "too_big" }, { status: 413 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return NextResponse.json({ error: "not_image" }, { status: 415 });

  const key = `img/${randomUUID()}.${kind.ext}`;
  await putFile(key, bytes, kind.mime);
  const [row] = await db
    .insert(schema.files)
    .values({
      key,
      originalName: file.name.replace(/[\r\n"]/g, "").slice(0, 200) || `cover.${kind.ext}`,
      mime: kind.mime,
      size: bytes.length,
    })
    .returning({ id: schema.files.id });
  return NextResponse.json({ id: row.id });
}
