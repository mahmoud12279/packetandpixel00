import { randomUUID } from "node:crypto";
import { Readable, Transform } from "node:stream";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getUser, isAdmin } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";
import { deleteFile, putStream } from "@/lib/storage";

// A raw (not multipart) upload, so a large video is streamed to storage instead of being held in memory.
const MAX_BYTES = Number(process.env.VIDEO_MAX_MB ?? 2048) * 1024 * 1024;

/** MP4/M4V start with "ftyp" at byte 4; WebM starts with the EBML marker. Anything else is refused. */
function sniff(head: Buffer): "video/mp4" | "video/webm" | null {
  if (head.subarray(4, 8).toString("latin1") === "ftyp") return "video/mp4";
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return "video/webm";
  return null;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  const user = await getUser();
  if (!isAdmin(user)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!request.body) return NextResponse.json({ error: "missing_file" }, { status: 400 });

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) return NextResponse.json({ error: "too_big" }, { status: 413 });

  let name = "video";
  try {
    name = decodeURIComponent(request.headers.get("x-file-name") ?? "video");
  } catch {}
  name = name.replace(/[\r\n"\\/]/g, "").slice(0, 200) || "video";

  const key = `video/${randomUUID()}`;
  let mime: "video/mp4" | "video/webm" | null = null;
  let size = 0;
  let head = Buffer.alloc(0);
  const check = new Transform({
    transform(chunk: Buffer, _enc, done) {
      size += chunk.length;
      if (size > MAX_BYTES) return done(new Error("too_big"));
      if (!mime) {
        head = Buffer.concat([head, chunk]);
        if (head.length >= 12) {
          mime = sniff(head);
          if (!mime) return done(new Error("not_video"));
        }
      }
      done(null, chunk);
    },
    flush(done) {
      done(mime ? null : new Error("not_video"));
    },
  });

  try {
    await putStream(key, Readable.fromWeb(request.body as never), check, "video/mp4");
  } catch (error) {
    await deleteFile(key);
    const reason = error instanceof Error ? error.message : "";
    if (reason === "too_big") return NextResponse.json({ error: "too_big" }, { status: 413 });
    if (reason === "not_video") return NextResponse.json({ error: "not_video" }, { status: 415 });
    console.error("[upload-video]", error);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }

  const [row] = await db
    .insert(schema.files)
    .values({ key, originalName: name, mime: mime ?? "video/mp4", size })
    .returning({ id: schema.files.id, name: schema.files.originalName });
  return NextResponse.json({ id: row.id, name: row.name, size });
}
