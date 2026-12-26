import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { sql } from "drizzle-orm";
import { openDatabase } from "./database.ts";

test("opens an in-memory database and applies migrations", (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.$client.close());

  // Drizzle creates this table when the migrator runs.
  const tables = db.all(
    sql`select name from sqlite_master where name = '__drizzle_migrations'`,
  );
  assert.deepEqual(tables, [{ name: "__drizzle_migrations" }]);
});

test("creates the missing parent directory", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "inventory-api-"));
  t.after(() => rmSync(dir, { recursive: true }));

  const db = openDatabase(join(dir, "nested", "test.db"));
  db.$client.close();
});

test("throws when the database cannot be opened", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "inventory-api-"));
  t.after(() => rmSync(dir, { recursive: true }));

  // A directory is not a database file.
  assert.throws(() => openDatabase(dir), /unable to open database file/);
});
