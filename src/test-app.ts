import type { TestContext } from "node:test";
import type { Express } from "express";
import { type Logger, pino } from "pino";
import request from "supertest";
import { buildApp } from "./app.ts";
import type { Clock } from "./clock.ts";
import { type AppDatabase, openDatabase } from "./db/database.ts";
import { createEmployee } from "./features/employees/employees.ts";

/**
 * Builds the application for a test, with a new in-memory database and a clock
 * that moves only when the test advances it.
 */
export function buildTestApp(
  t: TestContext,
  options: { logger?: Logger; cookieSecure?: boolean } = {},
) {
  const db = openDatabase(":memory:");
  t.after(() => db.$client.close());
  let time = Date.parse("2026-01-01T08:00:00Z");
  const clock: Clock = () => new Date(time);
  const advanceTime = (ms: number) => {
    time += ms;
  };
  const app = buildApp({
    logger: pino({ level: "silent" }),
    cookieSecure: true,
    ...options,
    db,
    clock,
  });
  return { app, db, clock, advanceTime };
}

/** Creates an employee and returns an agent with the employee's session. */
export async function logInNewEmployee(
  { app, db }: { app: Express; db: AppDatabase },
  username: string,
) {
  const credentials = { username, password: "correct horse battery" };
  await createEmployee(db, credentials);
  const response = await request(app)
    .post("/auth/login")
    .send(credentials)
    .expect(200);
  const [cookie = ""] = response.get("Set-Cookie") ?? [];
  const [pair = ""] = cookie.split(";");
  return request.agent(app).set("Cookie", pair);
}
