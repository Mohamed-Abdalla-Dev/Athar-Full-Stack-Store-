import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

// Reuse Pool across Next.js dev HMR reloads to avoid exhausting Neon connections
const globalForDb = globalThis as unknown as {
  neonPool?: Pool;
};

const pool =
  globalForDb.neonPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.neonPool = pool;
}

export const db = drizzle({
  client: pool,
  schema,
});
