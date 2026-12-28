import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTestApp } from "../../test-app.ts";
import { createEmployee } from "../employees/employees.ts";
import { sessions } from "./sessions.table.ts";
import {
  createSession,
  deleteExpiredSessions,
  resolveSession,
} from "./sessions.ts";

const minute = 60 * 1000;

test("the cleanup deletes expired sessions and keeps valid ones", async (t) => {
  const { db, clock, advanceTime } = buildTestApp(t);
  const { id } = await createEmployee(db, {
    username: "anna",
    password: "correct horse battery",
  });
  // At the cleanup it is 12 hours old, but active 30 minutes ago.
  const old = createSession(db, id, clock());
  for (let i = 0; i < 22; i++) {
    advanceTime(30 * minute);
    assert.ok(resolveSession(db, old, clock()));
  }
  // At the cleanup it is inactive for 60 minutes.
  createSession(db, id, clock());
  advanceTime(30 * minute);
  assert.ok(resolveSession(db, old, clock()));
  const valid = createSession(db, id, clock());
  advanceTime(30 * minute);
  assert.equal(db.select().from(sessions).all().length, 3);

  deleteExpiredSessions(db, clock());

  assert.equal(db.select().from(sessions).all().length, 1);
  assert.ok(resolveSession(db, valid, clock()));
});
