// Adds 15 DRAFT courses (5 tracks x 3 levels) with cover images from seed/covers.
//   npm run seed:courses
// Safe to run again: existing courses are kept, and only a missing cover is filled in.
// Prices are 0 and the courses are unpublished: set the price, add lessons, then publish from the admin.
// Covers are copied to data/uploads (local storage). If you use S3/R2, upload the covers from the admin instead.

const { createClient } = require("@libsql/client");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const url = process.env.DATABASE_URL || "file:./data/app.db";
const root = process.cwd();

const tracks = {
  fundamentals: { en: "Fundamentals", ar: "الأساسيات" },
  networking: { en: "Networking", ar: "الشبكات" },
  defensive: { en: "Defensive Security", ar: "الأمن الدفاعي" },
  offensive: { en: "Offensive Security", ar: "الأمن الهجومي" },
  web: { en: "Web Security", ar: "أمن الويب" },
};
const levels = {
  beginner: { en: "Beginner", ar: "مبتدئ", sEn: "A first step for people new to the topic.", sAr: "خطوة أولى لمن يبدأ في هذا المجال." },
  intermediate: { en: "Intermediate", ar: "متوسط", sEn: "Build on the basics with hands-on practice.", sAr: "تبني على الأساسيات بتطبيق عملي." },
  advanced: { en: "Advanced", ar: "متقدم", sEn: "Deep, job-level skills for experienced learners.", sAr: "مهارات متعمقة بمستوى سوق العمل للمتمرسين." },
};

(async () => {
  const db = createClient({ url });
  let made = 0;
  for (const [t, tn] of Object.entries(tracks)) {
    for (const [l, ln] of Object.entries(levels)) {
      const slug = `${t}-${l}`;
      const src = path.join(root, "seed", "covers", `${slug}.webp`);
      if (!fs.existsSync(src)) {
        console.error("Missing cover:", src);
        process.exit(1);
      }
      const existing = (await db.execute({ sql: "select id, cover_file_id from courses where slug = ?", args: [slug] })).rows[0];
      if (existing && existing.cover_file_id) continue;

      const key = `img/${randomUUID()}.webp`;
      const dest = path.join(root, "data", "uploads", key);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(src, dest);
      const fileId = randomUUID();
      await db.execute({
        sql: "insert into files (id, key, original_name, mime, size, created_at) values (?, ?, ?, 'image/webp', ?, ?)",
        args: [fileId, key, `${slug}.webp`, fs.statSync(src).size, Math.floor(Date.now() / 1000)],
      });

      if (existing) {
        await db.execute({ sql: "update courses set cover_file_id = ? where id = ?", args: [fileId, existing.id] });
      } else {
        await db.execute({
          sql: `insert into courses (id, slug, title_en, title_ar, summary_en, summary_ar, level, track, cover_file_id, price_cents, published, created_at)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
          args: [randomUUID(), slug, `${tn.en} - ${ln.en}`, `${tn.ar} - ${ln.ar}`, ln.sEn, ln.sAr, l, t, fileId, Math.floor(Date.now() / 1000)],
        });
        made++;
      }
    }
  }
  console.log(`Done. ${made} new draft course(s). Open the admin > Courses to set prices, add lessons and publish.`);
  process.exit(0);
})();
