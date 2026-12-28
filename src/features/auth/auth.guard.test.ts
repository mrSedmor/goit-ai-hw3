import assert from "node:assert/strict";
import { test } from "node:test";
import { Router } from "express";
import { pino } from "pino";
import request from "supertest";
import { buildApp } from "../../app.ts";

const unauthenticated = {
  error: { code: "unauthenticated", message: "Authentication is required" },
};

function buildTestApp() {
  return buildApp({ logger: pino({ level: "silent" }) });
}

test("an unknown path responds with 401 without a session", async () => {
  await request(buildTestApp()).get("/unknown").expect(401, unauthenticated);
});

test("only GET is public on /health", async () => {
  const app = buildTestApp();

  await request(app).post("/health").expect(401, unauthenticated);
  await request(app).options("/health").expect(401, unauthenticated);
});

test("a router registered after the guard is protected without extra code", async () => {
  let handled = false;
  const router = Router();
  router.get("/products", (_req, res) => {
    handled = true;
    res.json([]);
  });
  const app = buildTestApp();
  app.use(router);

  await request(app).get("/products").expect(401, unauthenticated);
  assert.equal(handled, false);
});
