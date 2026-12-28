import assert from "node:assert/strict";
import { test } from "node:test";
import { Router } from "express";
import request from "supertest";
import { buildTestApp } from "../../test-app.ts";
import { createEmployee } from "../employees/employees.ts";
import { createSession } from "../sessions/sessions.ts";

const unauthenticated = {
  error: { code: "unauthenticated", message: "Authentication is required" },
};

test("an unknown path responds with 401 without a session", async (t) => {
  const { app } = buildTestApp(t);

  await request(app).get("/unknown").expect(401, unauthenticated);
});

test("an unknown path responds with 404 with a valid session", async (t) => {
  const { app, db, clock } = buildTestApp(t);
  const { id } = await createEmployee(db, {
    username: "anna",
    password: "correct horse battery",
  });
  const cookie = `session=${createSession(db, id, clock())}`;

  await request(app)
    .get("/unknown")
    .set("Cookie", cookie)
    .expect(404, {
      error: { code: "not_found", message: "The path does not exist" },
    });
});

test("only POST is public on /auth/login", async (t) => {
  const { app } = buildTestApp(t);

  await request(app).get("/auth/login").expect(401, unauthenticated);
  await request(app).options("/auth/login").expect(401, unauthenticated);
});

test("only GET is public on /health", async (t) => {
  const { app } = buildTestApp(t);

  await request(app).post("/health").expect(401, unauthenticated);
  await request(app).options("/health").expect(401, unauthenticated);
});

test("a router registered after the guard is protected without extra code", async (t) => {
  let handled = false;
  const router = Router();
  router.get("/products", (_req, res) => {
    handled = true;
    res.json([]);
  });
  const { app } = buildTestApp(t);
  app.use(router);

  await request(app).get("/products").expect(401, unauthenticated);
  assert.equal(handled, false);
});
