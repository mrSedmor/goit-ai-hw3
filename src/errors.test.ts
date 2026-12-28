import assert from "node:assert/strict";
import { test } from "node:test";
import { pino } from "pino";
import request from "supertest";
import { buildTestApp } from "./test-app.ts";

test("an unexpected error responds with 500 without details and logs its cause", async (t) => {
  const lines: string[] = [];
  const logger = pino({}, { write: (line: string) => lines.push(line) });
  const { app } = buildTestApp(t, { logger });
  // Makes the health response fail while the error response still works.
  app.set("json replacer", (key: string, value: unknown) => {
    if (key === "status") throw new Error("secret cause");
    return value;
  });

  await request(app)
    .get("/health")
    .expect(500, {
      error: { code: "internal_error", message: "Internal server error" },
    });

  const errors = lines
    .map((line) => JSON.parse(line))
    .filter((entry) => entry.level === pino.levels.values.error);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].err.message, "secret cause");
  assert.match(errors[0].err.stack, /errors\.test\.ts/);
});
