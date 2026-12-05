import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? "file:./data/app.db";

const globalForDb = globalThis as unknown as {
  __client?: ReturnType<typeof createClient>;
};

const client =
  globalForDb.__client ??
  createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });

if (process.env.NODE_ENV !== "production") globalForDb.__client = client;

export const db = drizzle(client, { schema });
export { schema };
