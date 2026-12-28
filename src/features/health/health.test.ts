import { test } from "node:test";
import request from "supertest";
import { buildTestApp } from "../../test-app.ts";

test("GET /health responds with 200 and status ok", async (t) => {
  const { app } = buildTestApp(t);

  await request(app).get("/health").expect(200, { status: "ok" });
});
