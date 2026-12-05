import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { account } from "@/lib/account-i18n";
import { pick } from "@/lib/i18n";
import { sendMail } from "@/lib/mail";
import { siteUrl } from "@/lib/payments/config";

/** Best-effort email to the student about their order. Never throws: a mail problem must not undo a payment. */
export async function notifyOrder(orderId: string, outcome: "paid" | "rejected") {
  try {
    const [row] = await db
      .select({ user: schema.users, course: schema.courses })
      .from(schema.orders)
      .innerJoin(schema.users, eq(schema.users.id, schema.orders.userId))
      .innerJoin(schema.courses, eq(schema.courses.id, schema.orders.courseId))
      .where(eq(schema.orders.id, orderId))
      .limit(1);
    if (!row) return;
    // Orders do not store a language, so every message goes out in Arabic and English.
    const parts = (["ar", "en"] as const).map((lang) => {
      const a = account(lang);
      const title = pick(row.course, "title", lang);
      const link = `${siteUrl()}/${lang}/courses/${row.course.slug}/learn`;
      return outcome === "paid"
        ? { subject: a.paidSubject(title), body: a.paidBody(row.user.name, title, link) }
        : { subject: a.rejectedSubject(title), body: a.rejectedBody(row.user.name, title) };
    });
    await sendMail(
      row.user.email,
      parts.map((p) => p.subject).join(" / "),
      parts.map((p) => p.body).join("\n\n----------\n\n"),
    );
  } catch (error) {
    console.error("[order-mail]", error);
  }
}
