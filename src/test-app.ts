import type { TestContext } from "node:test";
import { type Logger, pino } from "pino";
import { buildApp } from "./app.ts";
import { openDatabase } from "./db/database.ts";

/** Builds the application for a test, with a new in-memory database. */
export function buildTestApp(
  t: TestContext,
  options: { logger?: Logger; cookieSecure?: boolean } = {},
) {
  const db = openDatabase(":memory:");
  t.after(() => db.$client.close());
  const app = buildApp({
    logger: pino({ level: "silent" }),
    cookieSecure: true,
    ...options,
    db,
  });
  return { app, db };
}
