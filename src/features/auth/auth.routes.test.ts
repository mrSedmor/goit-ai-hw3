import assert from "node:assert/strict";
import { createHook } from "node:async_hooks";
import { createHash } from "node:crypto";
import { test } from "node:test";
import type { Express } from "express";
import { pino } from "pino";
import request from "supertest";
import type { AppDatabase } from "../../db/database.ts";
import { buildTestApp } from "../../test-app.ts";
import { employees } from "../employees/employees.table.ts";
import {
  createEmployee,
  deactivateEmployee,
  setPassword,
} from "../employees/employees.ts";
import { sessions } from "../sessions/sessions.table.ts";

const password = "correct horse battery";
const minute = 60 * 1000;
const hour = 60 * minute;

const unauthenticated = {
  error: { code: "unauthenticated", message: "Authentication is required" },
};

const invalidCredentials = {
  error: {
    code: "invalid_credentials",
    message: "Username or password is incorrect",
  },
};

/** The session cookie of a login response, as a client sends it back. */
function sessionCookie(response: request.Response): string {
  const [cookie = ""] = response.get("Set-Cookie") ?? [];
  const [pair = ""] = cookie.split(";");
  assert.match(pair, /^session=./);
  return pair;
}

async function logIn(
  app: Express,
  username: string,
  previousCookie = "",
): Promise<string> {
  const response = await request(app)
    .post("/auth/login")
    .set("Cookie", previousCookie)
    .send({ username, password })
    .expect(200);
  return sessionCookie(response);
}

test("an employee logs in and sees who is logged in", async (t) => {
  const { app, db } = buildTestApp(t);
  const anna = await createEmployee(db, { username: "anna", password });
  await createEmployee(db, { username: "boris", password });

  const response = await request(app)
    .post("/auth/login")
    .send({ username: "anna", password })
    .expect(200, { id: anna.id, username: "anna" });

  await request(app)
    .get("/auth/me")
    .set("Cookie", sessionCookie(response))
    .expect(200, { id: anna.id, username: "anna" });
});

test("the username at login can have any letter case", async (t) => {
  const { app, db } = buildTestApp(t);
  await createEmployee(db, { username: "anna.k", password });

  await request(app)
    .post("/auth/login")
    .send({ username: "ANNA.k", password })
    .expect(200, { id: 1, username: "anna.k" });
});

for (const [description, body] of [
  ["malformed JSON", '{ "username": "anna", '],
  ["no body", ""],
  ["a body that is not an object", "[]"],
  ["no username", JSON.stringify({ password })],
  ["no password", JSON.stringify({ username: "anna" })],
  [
    "a username that is not a string",
    JSON.stringify({ username: 1, password }),
  ],
  [
    "a password that is not a string",
    JSON.stringify({ username: "anna", password: [password] }),
  ],
  [
    "a password of 129 characters",
    JSON.stringify({ username: "anna", password: "a".repeat(129) }),
  ],
  [
    "a body over the size limit",
    JSON.stringify({ username: "a".repeat(200_000), password }),
  ],
] as const) {
  test(`login with ${description} responds with 400`, async (t) => {
    const { app } = buildTestApp(t);

    const response = await request(app)
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send(body)
      .expect(400);

    assert.equal(response.body.error.code, "invalid_request");
    assert.equal(response.get("Set-Cookie"), undefined);
  });
}

test("a password of 128 emoji is not too long at login", async (t) => {
  const { app, db } = buildTestApp(t);
  const longest = "🔑".repeat(128);
  await createEmployee(db, { username: "anna", password: longest });

  await request(app)
    .post("/auth/login")
    .send({ username: "anna", password: longest })
    .expect(200);
});

test("every refused login gets the same response after the same hash computation", async (t) => {
  const { app, db } = buildTestApp(t);
  await createEmployee(db, { username: "kate", password });
  await createEmployee(db, { username: "former", password });
  deactivateEmployee(db, "former");
  let hashComputations = 0;
  const hook = createHook({
    init(_id, type) {
      if (type === "SCRYPTREQUEST") hashComputations++;
    },
  }).enable();
  t.after(() => hook.disable());

  for (const credentials of [
    { username: "kate", password: "wrong horse battery" },
    { username: "kate", password: "short" },
    { username: "former", password },
    { username: "unknown", password },
    { username: "not a username", password },
    // The Kelvin sign: its lower-case form is an ordinary "k".
    { username: "\u212Aate", password },
  ]) {
    hashComputations = 0;
    const response = await request(app)
      .post("/auth/login")
      .send(credentials)
      .expect(401, invalidCredentials);
    assert.equal(response.get("Set-Cookie"), undefined);
    assert.equal(hashComputations, 1, JSON.stringify(credentials));
  }
});

for (const cookieSecure of [true, false]) {
  test(`the session cookie has the right attributes with cookieSecure=${cookieSecure}`, async (t) => {
    const { app, db } = buildTestApp(t, { cookieSecure });
    await createEmployee(db, { username: "anna", password });

    const response = await request(app)
      .post("/auth/login")
      .send({ username: "anna", password })
      .expect(200);

    const cookies = response.get("Set-Cookie") ?? [];
    assert.equal(cookies.length, 1);
    const attributes = (cookies[0] ?? "")
      .split("; ")
      .slice(1)
      // Express adds `Expires` for old clients. `Max-Age` takes precedence.
      .filter((attribute) => !attribute.startsWith("Expires="));
    assert.deepEqual(
      attributes.sort(),
      [
        "HttpOnly",
        "Max-Age=43200",
        "Path=/",
        "SameSite=Strict",
        ...(cookieSecure ? ["Secure"] : []),
      ].sort(),
    );
  });
}

for (const [description, cookie] of [
  ["no cookie", ""],
  ["an empty session cookie", "session="],
  ["an unknown session cookie", "session=unknown"],
  ["only other cookies", "theme=dark"],
] as const) {
  test(`GET /auth/me with ${description} responds with 401`, async (t) => {
    const { app, db } = buildTestApp(t);
    await createEmployee(db, { username: "anna", password });
    await logIn(app, "anna");

    await request(app)
      .get("/auth/me")
      .set("Cookie", cookie)
      .expect(401, {
        error: {
          code: "unauthenticated",
          message: "Authentication is required",
        },
      });
  });
}

test("an employee can have several sessions at once", async (t) => {
  const { app, db } = buildTestApp(t);
  await createEmployee(db, { username: "anna", password });

  const phone = await logIn(app, "anna");
  const computer = await logIn(app, "anna");

  assert.notEqual(phone, computer);
  for (const cookie of [phone, computer]) {
    await request(app).get("/auth/me").set("Cookie", cookie).expect(200);
  }
});

for (const cookieSecure of [true, false]) {
  test(`logout ends the session and clears the cookie with cookieSecure=${cookieSecure}`, async (t) => {
    const { app, db } = buildTestApp(t, { cookieSecure });
    await createEmployee(db, { username: "anna", password });
    const cookie = await logIn(app, "anna");

    const response = await request(app)
      .post("/auth/logout")
      .set("Cookie", cookie)
      .expect(204);

    assert.equal(db.select().from(sessions).all().length, 0);
    const cookies = response.get("Set-Cookie") ?? [];
    assert.equal(cookies.length, 1);
    const [pair, ...attributes] = (cookies[0] ?? "").split("; ");
    assert.equal(pair, "session=");
    assert.deepEqual(
      attributes.sort(),
      [
        "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
        "HttpOnly",
        "Path=/",
        "SameSite=Strict",
        ...(cookieSecure ? ["Secure"] : []),
      ].sort(),
    );
    await request(app)
      .get("/auth/me")
      .set("Cookie", cookie)
      .expect(401, unauthenticated);
    await request(app)
      .post("/auth/logout")
      .set("Cookie", cookie)
      .expect(401, unauthenticated);
  });
}

test("logout without a valid session responds with 401", async (t) => {
  const { app, db, advanceTime } = buildTestApp(t);
  await createEmployee(db, { username: "anna", password });
  const expired = await logIn(app, "anna");
  advanceTime(60 * minute);

  for (const cookie of ["", "session=unknown", expired]) {
    await request(app)
      .post("/auth/logout")
      .set("Cookie", cookie)
      .expect(401, unauthenticated);
  }
});

test("logout keeps the other sessions of the employee", async (t) => {
  const { app, db } = buildTestApp(t);
  await createEmployee(db, { username: "anna", password });
  const phone = await logIn(app, "anna");
  const computer = await logIn(app, "anna");

  await request(app).post("/auth/logout").set("Cookie", phone).expect(204);

  await request(app).get("/auth/me").set("Cookie", phone).expect(401);
  await request(app).get("/auth/me").set("Cookie", computer).expect(200);
});

test("a login with the cookie of an existing session replaces that session", async (t) => {
  const { app, db } = buildTestApp(t);
  await createEmployee(db, { username: "anna", password });
  await createEmployee(db, { username: "boris", password });
  const otherDevice = await logIn(app, "anna");
  const first = await logIn(app, "anna");

  const second = await logIn(app, "anna", first);

  assert.notEqual(second, first);
  assert.equal(db.select().from(sessions).all().length, 2);
  await request(app).get("/auth/me").set("Cookie", first).expect(401);
  await request(app).get("/auth/me").set("Cookie", second).expect(200);
  await request(app).get("/auth/me").set("Cookie", otherDevice).expect(200);

  // The session is replaced also when another employee logs in.
  const boris = await logIn(app, "boris", second);
  await request(app).get("/auth/me").set("Cookie", second).expect(401);
  await request(app).get("/auth/me").set("Cookie", boris).expect(200);
});

test("a failed login keeps the existing session", async (t) => {
  const { app, db } = buildTestApp(t);
  await createEmployee(db, { username: "anna", password });
  const cookie = await logIn(app, "anna");

  for (const [body, status] of [
    [{ username: "anna", password: "wrong horse battery" }, 401],
    [{ username: "anna" }, 400],
  ] as const) {
    const response = await request(app)
      .post("/auth/login")
      .set("Cookie", cookie)
      .send(body)
      .expect(status);
    assert.equal(response.get("Set-Cookie"), undefined);
    await request(app).get("/auth/me").set("Cookie", cookie).expect(200);
  }
});

test("a session ends 60 minutes after the last recorded activity", async (t) => {
  const { app, db, advanceTime } = buildTestApp(t);
  await createEmployee(db, { username: "anna", password });
  const cookie = await logIn(app, "anna");

  // This request is recorded, so the 60 minutes start again.
  advanceTime(60 * minute - 1);
  await request(app).get("/auth/me").set("Cookie", cookie).expect(200);
  advanceTime(60 * minute - 1);
  await request(app).get("/auth/me").set("Cookie", cookie).expect(200);

  advanceTime(60 * minute);
  // The row still exists: only a login or a server start deletes it.
  assert.equal(db.select().from(sessions).all().length, 1);
  await request(app)
    .get("/auth/me")
    .set("Cookie", cookie)
    .expect(401, {
      error: { code: "unauthenticated", message: "Authentication is required" },
    });
});

test("activity prolongs a session only 5 minutes after the last record", async (t) => {
  const { app, db, advanceTime } = buildTestApp(t);
  await createEmployee(db, { username: "anna", password });
  const early = await logIn(app, "anna");
  const late = await logIn(app, "anna");

  advanceTime(5 * minute - 1);
  await request(app).get("/auth/me").set("Cookie", early).expect(200);
  advanceTime(1);
  // Any request with a valid session is activity, even to an unknown path.
  await request(app).get("/unknown").set("Cookie", late).expect(404);

  advanceTime(55 * minute);
  await request(app).get("/auth/me").set("Cookie", early).expect(401);
  await request(app).get("/auth/me").set("Cookie", late).expect(200);
});

test("a session with constant activity ends 12 hours after login", async (t) => {
  const { app, db, advanceTime } = buildTestApp(t);
  await createEmployee(db, { username: "anna", password });
  const cookie = await logIn(app, "anna");

  for (let elapsed = 0; elapsed < 11.5 * hour; elapsed += 30 * minute) {
    advanceTime(30 * minute);
    await request(app).get("/auth/me").set("Cookie", cookie).expect(200);
  }
  advanceTime(30 * minute - 1);
  await request(app).get("/auth/me").set("Cookie", cookie).expect(200);

  advanceTime(1);
  await request(app).get("/auth/me").set("Cookie", cookie).expect(401);
});

test("only a successful login deletes expired sessions", async (t) => {
  const { app, db, advanceTime } = buildTestApp(t);
  await createEmployee(db, { username: "anna", password });
  await logIn(app, "anna");
  advanceTime(minute);
  const valid = await logIn(app, "anna");
  advanceTime(59 * minute);

  await request(app)
    .post("/auth/login")
    .send({ username: "anna", password: "wrong horse battery" })
    .expect(401);
  assert.equal(db.select().from(sessions).all().length, 2);

  const created = await logIn(app, "anna");
  assert.equal(db.select().from(sessions).all().length, 2);
  for (const cookie of [valid, created]) {
    await request(app).get("/auth/me").set("Cookie", cookie).expect(200);
  }
});

test("a new password replaces the old one and ends all sessions of the employee", async (t) => {
  const { app, db } = buildTestApp(t);
  const anna = await createEmployee(db, { username: "anna", password });
  await createEmployee(db, { username: "boris", password });
  const phone = await logIn(app, "anna");
  const computer = await logIn(app, "anna");
  const boris = await logIn(app, "boris");
  const newPassword = "battery horse correct";

  const changed = await setPassword(db, {
    username: "ANNA",
    password: newPassword,
  });

  assert.deepEqual(changed, anna);
  for (const cookie of [phone, computer]) {
    await request(app)
      .get("/auth/me")
      .set("Cookie", cookie)
      .expect(401, unauthenticated);
  }
  await request(app).get("/auth/me").set("Cookie", boris).expect(200);
  await request(app)
    .post("/auth/login")
    .send({ username: "anna", password })
    .expect(401, invalidCredentials);
  await request(app)
    .post("/auth/login")
    .send({ username: "anna", password: newPassword })
    .expect(200, anna);
});

test("deactivation ends all sessions of the employee and refuses login", async (t) => {
  const { app, db } = buildTestApp(t);
  const anna = await createEmployee(db, { username: "anna", password });
  await createEmployee(db, { username: "boris", password });
  const phone = await logIn(app, "anna");
  const computer = await logIn(app, "anna");
  const boris = await logIn(app, "boris");

  assert.deepEqual(deactivateEmployee(db, "ANNA"), anna);

  for (const cookie of [phone, computer]) {
    await request(app)
      .get("/auth/me")
      .set("Cookie", cookie)
      .expect(401, unauthenticated);
  }
  await request(app).get("/auth/me").set("Cookie", boris).expect(200);
  await request(app)
    .post("/auth/login")
    .send({ username: "anna", password })
    .expect(401, invalidCredentials);
});

test("a new password does not reactivate a deactivated employee", async (t) => {
  const { app, db } = buildTestApp(t);
  await createEmployee(db, { username: "anna", password });
  deactivateEmployee(db, "anna");
  const newPassword = "battery horse correct";

  await setPassword(db, { username: "anna", password: newPassword });

  await request(app)
    .post("/auth/login")
    .send({ username: "anna", password: newPassword })
    .expect(401, invalidCredentials);
});

for (const [description, change] of [
  ["deactivation", (db: AppDatabase) => deactivateEmployee(db, "anna")],
  [
    "a new password",
    // Changes the row directly, because `setPassword` cannot finish while the
    // login computes its hash.
    (db: AppDatabase) =>
      db.update(employees).set({ passwordHash: "another hash" }).run(),
  ],
] as const) {
  test(`${description} during a login refuses that login`, async (t) => {
    const { app, db } = buildTestApp(t);
    await createEmployee(db, { username: "anna", password });
    const hook = createHook({
      init(_id, type) {
        if (type === "SCRYPTREQUEST") change(db);
      },
    }).enable();
    t.after(() => hook.disable());

    await request(app)
      .post("/auth/login")
      .send({ username: "anna", password })
      .expect(401, invalidCredentials);

    assert.equal(db.select().from(sessions).all().length, 0);
  });
}

test("the database holds only the SHA-256 hash of the token", async (t) => {
  const { app, db } = buildTestApp(t);
  await createEmployee(db, { username: "anna", password });

  const cookie = await logIn(app, "anna");

  const token = cookie.slice("session=".length);
  // 256 bits need at least 43 characters in Base64.
  assert.match(token, /^[\w-]{43,}$/);
  const rows = db.select().from(sessions).all();
  assert.equal(rows.length, 1);
  assert.equal(
    rows[0]?.tokenHash,
    createHash("sha256").update(token).digest("hex"),
  );
  assert.equal(db.$client.serialize().includes(token), false);
});

test("logs contain no session token and no password", async (t) => {
  const lines: string[] = [];
  const logger = pino(
    { level: "trace" },
    { write: (line: string) => lines.push(line) },
  );
  const { app, db } = buildTestApp(t, { logger });
  await createEmployee(db, { username: "anna", password });

  const cookie = await logIn(app, "anna");
  await request(app).get("/auth/me").set("Cookie", cookie).expect(200);
  await request(app)
    .post("/auth/login")
    .send({ username: "anna", password: `${password}!` })
    .expect(401);
  await request(app)
    .post("/auth/login")
    .set("Content-Type", "application/json")
    .send(`{ "password": "${password}"`)
    .expect(400);
  // An unexpected error is logged with more details.
  db.$client.exec("drop table sessions");
  await request(app).get("/auth/me").set("Cookie", cookie).expect(500);
  await request(app)
    .post("/auth/login")
    .send({ username: "anna", password })
    .expect(500);

  const log = lines.join("");
  assert.equal(lines.length, 6);
  const token = cookie.slice("session=".length);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  for (const secret of [token, tokenHash, password]) {
    assert.equal(log.includes(secret), false, log);
  }
});
