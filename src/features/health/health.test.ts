import { test } from "node:test";
import { pino } from "pino";
import request from "supertest";
import { buildApp } from "../../app.ts";

test("GET /health responds with 200 and status ok", async () => {
  const app = buildApp({ logger: pino({ level: "silent" }) });

  await request(app).get("/health").expect(200, { status: "ok" });
});
