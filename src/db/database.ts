import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

const migrationsFolder = resolve(import.meta.dirname, "../../drizzle");

export type AppDatabase = ReturnType<typeof openDatabase>;

/** What a function needs to work both alone and inside a transaction. */
export type DatabaseOrTransaction = Omit<AppDatabase, "$client">;

/** Opens the SQLite database and applies pending migrations. */
export function openDatabase(path: string) {
  mkdirSync(dirname(path), { recursive: true });
  const db = drizzle(new Database(path));
  migrate(db, { migrationsFolder });
  return db;
}
