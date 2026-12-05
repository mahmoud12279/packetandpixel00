// Backs up the database and the uploaded files into ./backups/<timestamp>/.
//   npm run backup
// Options (environment): BACKUP_DIR (default ./backups), BACKUP_KEEP (how many to keep, default 14).
// Files kept in S3/R2 are not copied here: turn on versioning or lifecycle backup on the bucket itself.
import { createClient } from "@libsql/client";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const url = process.env.DATABASE_URL ?? "file:./data/app.db";
const outRoot = resolve(process.env.BACKUP_DIR ?? "backups");
const keep = Math.max(1, Number(process.env.BACKUP_KEEP ?? 14));

if (!url.startsWith("file:")) {
  console.error("Backup only handles a local SQLite file (DATABASE_URL=file:...). For a hosted database use its own backup tool.");
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
const dir = join(outRoot, stamp);
mkdirSync(outRoot, { recursive: true });
try {
  mkdirSync(dir); // not recursive: if a backup from this same second exists we must never touch it
} catch {
  console.error("A backup was already made in this second. Try again in a moment.");
  process.exit(1);
}

try {
  // VACUUM INTO writes a consistent copy even while the site is running and writing.
  const db = createClient({ url });
  const target = join(dir, "app.db").replace(/\\/g, "/").replace(/'/g, "''");
  await db.execute(`VACUUM INTO '${target}'`);
  db.close();

  const uploads = resolve("data/uploads");
  if (existsSync(uploads)) cpSync(uploads, join(dir, "uploads"), { recursive: true });

  const old = readdirSync(outRoot)
    .filter((n) => /^\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}$/.test(n) && statSync(join(outRoot, n)).isDirectory())
    .sort();
  for (const n of old.slice(0, Math.max(0, old.length - keep))) rmSync(join(outRoot, n), { recursive: true, force: true });

  console.log(`Backup saved: ${dir}`);
  console.log(`Kept the latest ${Math.min(old.length, keep)} backup(s).`);
} catch (e) {
  rmSync(dir, { recursive: true, force: true });
  console.error("Backup failed:", e instanceof Error ? e.message : e);
  process.exit(1);
}
