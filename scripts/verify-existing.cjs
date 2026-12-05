// Marks every account that exists right now as email-confirmed.
// Run once when you turn on email confirmation for a site that already has students,
// so current students are not asked to confirm. New sign-ups after that still are.
//   npm run verify-existing
const { createClient } = require("@libsql/client");
const url = process.env.DATABASE_URL || "file:./data/app.db";
(async () => {
  const db = createClient({ url });
  const r = await db.execute("UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL");
  console.log(`Marked ${r.rowsAffected} account(s) as confirmed.`);
})().catch((e) => { console.error("Failed:", e.message); process.exit(1); });
