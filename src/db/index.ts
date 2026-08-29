import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import path from "path";
import * as schema from "./schema";

const dbPath =
  process.env.DATABASE_FILE || path.join(process.cwd(), "data", "pms.db");

// A module-level singleton so Next.js hot-reload / serverless invocations
// reuse a single sqlite connection instead of opening a new file handle
// every time this module is imported.
declare global {
   
  var __pmsSqlite: Database.Database | undefined;
}

const sqlite = global.__pmsSqlite ?? new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");
if (process.env.NODE_ENV !== "production") {
  global.__pmsSqlite = sqlite;
}

export const db = drizzle(sqlite, { schema });
export { sqlite };
