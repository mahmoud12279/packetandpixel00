import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getUser, isAdmin } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";
import { putFile } from "@/lib/storage";

const MAX_BYTES = 50 * 1024 * 1024;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  const user = await getUser();
  if (!isAdmin(user)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "missing_file" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "too_big" }, { status: 413 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  // Check the real file signature, not just the name the browser reports.
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
    return NextResponse.json({ error: "not_pdf" }, { status: 415 });
  }

  const key = `pdf/${randomUUID()}.pdf`;
  await putFile(key, bytes, "application/pdf");

  const [row] = await db
    .insert(schema.files)
    .values({
      key,
      originalName: file.name.replace(/[\r\n"]/g, "").slice(0, 200) || "document.pdf",
      mime: "application/pdf",
      size: bytes.length,
    })
    .returning({ id: schema.files.id, name: schema.files.originalName });

  return NextResponse.json({ id: row.id, name: row.name });
}
