// Creates an admin account, or promotes/resets an existing one.
//   node scripts/create-admin.cjs you@example.com "A-Strong-Password" "Your Name"
// Run it from the project folder. Choose a real password: the default is for local testing only.
// Creates (or resets) a TEST admin account in the local database.
//
// Usage, from the project folder:
//   node create-admin.cjs
//   node create-admin.cjs you@example.com YourPassword "Your Name"
//
// Default account:  admin@test.com  /  Admin@12345
// Delete this file and that account before you put the site online.

const { createClient } = require("@libsql/client");
const bcrypt = require("bcryptjs");
const { randomUUID, randomBytes } = require("node:crypto");

const email = (process.argv[2] || "admin@test.com").trim().toLowerCase();
const password = process.argv[3] || "Admin@12345";
const name = process.argv[4] || "Test Admin";
const url = process.env.DATABASE_URL || "file:./data/app.db";

if (password.length < 8) {
  console.error("The password must have at least 8 characters.");
  process.exit(1);
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const publicId = () => "PP-" + [...randomBytes(8)].map((b) => ALPHABET[b % 32]).join("");

(async () => {
  const db = createClient({ url });
  const hash = bcrypt.hashSync(password, 12);
  const found = await db.execute({ sql: "select id from users where email = ?", args: [email] });

  if (found.rows.length > 0) {
    await db.execute({
      sql: "update users set password_hash = ?, role = 'admin' where email = ?",
      args: [hash, email],
    });
    console.log("Existing account updated: now an admin, password reset.");
  } else {
    await db.execute({
      sql: "insert into users (id, name, email, password_hash, role, public_id, created_at) values (?, ?, ?, ?, 'admin', ?, ?)",
      args: [randomUUID(), name, email, hash, publicId(), Math.floor(Date.now() / 1000)],
    });
    console.log("Admin account created.");
  }
  console.log("Email:   " + email);
  console.log("Password: " + password);
  console.log("Log in at http://localhost:3000/ar/login");
})().catch((e) => {
  console.error("Failed:", e.message);
  console.error("Run `npx drizzle-kit push` first if the tables do not exist yet.");
  process.exit(1);
});
