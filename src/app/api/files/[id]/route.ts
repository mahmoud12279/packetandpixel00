import { and, eq, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getUser, isAdmin } from "@/lib/auth";
import { openFile } from "@/lib/storage";

const { files, lessons, enrollments, orders, courses } = schema;

export async function GET(
  request: Request,
  ctx: RouteContext<"/api/files/[id]">,
) {
  const { id } = await ctx.params;
  const download = new URL(request.url).searchParams.get("download") === "1";

  const [file] = await db.select().from(files).where(eq(files.id, id)).limit(1);
  if (!file) return new NextResponse("Not found", { status: 404 });

  // Which lesson uses this file? Access follows the lesson: free preview, enrolled student, or admin.
  const [lesson] = await db
    .select()
    .from(lessons)
    .where(or(eq(lessons.pdfFileId, id), eq(lessons.videoFileId, id)))
    .limit(1);

  const user = await getUser();
  let allowed = isAdmin(user);

  // A payment receipt is private to the student who uploaded it (and admins).
  if (!allowed && user) {
    const [receipt] = await db.select().from(orders).where(eq(orders.receiptFileId, id)).limit(1);
    if (receipt && receipt.userId === user.id) allowed = true;
  }
  // A cover image of a published course is public.
  if (!allowed) {
    const [cover] = await db
      .select({ id: courses.id })
      .from(courses)
      .where(and(eq(courses.coverFileId, id), eq(courses.published, true)))
      .limit(1);
    if (cover) allowed = true;
  }
  if (!allowed && lesson) {
    if (lesson.freePreview) allowed = true;
    else if (user) {
      const [row] = await db
        .select()
        .from(enrollments)
        .where(and(eq(enrollments.userId, user.id), eq(enrollments.courseId, lesson.courseId)))
        .limit(1);
      allowed = !!row;
    }
  }
  if (!allowed) return new NextResponse("Forbidden", { status: 403 });

  // Browsers ask for byte ranges to play and seek inside a video.
  let range: { start: number; end: number } | undefined;
  const rangeHeader = request.headers.get("range");
  if (rangeHeader && file.size > 0) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (m && (m[1] || m[2])) {
      let start = m[1] ? Number(m[1]) : file.size - Number(m[2]);
      let end = m[1] && m[2] ? Number(m[2]) : file.size - 1;
      start = Math.max(0, start);
      end = Math.min(end, file.size - 1);
      if (start > end || start >= file.size) {
        return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${file.size}` } });
      }
      range = { start, end };
    }
  }

  const opened = await openFile(file.key, {
    filename: file.originalName,
    download,
    mime: file.mime,
    range,
  }).catch(() => null);
  if (!opened) return new NextResponse("Not found", { status: 404 });

  if ("redirect" in opened) {
    return NextResponse.redirect(opened.redirect, { status: 302 });
  }

  const isVideo = file.mime.startsWith("video/");
  return new NextResponse(opened.stream, {
    status: range ? 206 : 200,
    headers: {
      "Content-Type": file.mime,
      "Content-Length": String(opened.size),
      ...(range ? { "Content-Range": `bytes ${range.start}-${range.end}/${opened.total}` } : {}),
      ...(isVideo ? { "Accept-Ranges": "bytes" } : {}),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      ...(file.mime === "application/pdf" || isVideo ? {} : { "Content-Security-Policy": "sandbox" }),
    },
  });
}
