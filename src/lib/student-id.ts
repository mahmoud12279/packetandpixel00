import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";

// 32 symbols without 0/O/1/I so an ID read aloud or copied by hand is not misread.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newPublicId(): string {
  const chars = [...randomBytes(8)].map((b) => ALPHABET[b % 32]).join("");
  return `PP-${chars}`;
}

/**
 * Gives the account a unique student ID if it has none yet and returns it. The unique index on
 * users.public_id is what guarantees no two accounts share an ID; on a collision we simply draw again.
 */
export async function ensurePublicId(userId: string): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const [current] = await db
      .select({ publicId: schema.users.publicId })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    if (current?.publicId) return current.publicId;
    try {
      const done = await db
        .update(schema.users)
        .set({ publicId: newPublicId() })
        .where(and(eq(schema.users.id, userId), isNull(schema.users.publicId)))
        .returning({ publicId: schema.users.publicId });
      if (done[0]?.publicId) return done[0].publicId;
    } catch {
      // Unique-index collision: try another ID.
    }
  }
  throw new Error("Could not assign a student ID");
}
