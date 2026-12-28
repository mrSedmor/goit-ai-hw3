import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import { type TestContext, test } from "node:test";
import { openDatabase } from "../../db/database.ts";
import { employees } from "./employees.table.ts";
import {
  createEmployee,
  deactivateEmployee,
  setPassword,
} from "./employees.ts";

const password = "correct horse battery";

function openTestDatabase(t: TestContext) {
  const db = openDatabase(":memory:");
  t.after(() => db.$client.close());
  return db;
}

test("creates an employee with the username in lower case", async (t) => {
  const db = openTestDatabase(t);

  const employee = await createEmployee(db, { username: "Anna.K", password });

  assert.deepEqual(employee, { id: 1, username: "anna.k" });
});

test("stores only a salted scrypt hash with its parameters", async (t) => {
  const db = openTestDatabase(t);
  await createEmployee(db, { username: "anna", password });
  await createEmployee(db, { username: "boris", password });

  const rows = db.select().from(employees).all();
  assert.equal(JSON.stringify(rows).includes(password), false);
  assert.notEqual(rows[0]?.passwordHash, rows[1]?.passwordHash);

  for (const { passwordHash } of rows) {
    const match = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/.exec(
      passwordHash,
    );
    assert.ok(match);
    const [, ln, r, p, salt = "", hash = ""] = match;
    const expected = scryptSync(password, Buffer.from(salt, "base64"), 32, {
      N: 2 ** Number(ln),
      r: Number(r),
      p: Number(p),
      maxmem: 256 * 1024 * 1024,
    });
    assert.equal(hash, expected.toString("base64"));
  }
});

test("rejects a taken username in any letter case", async (t) => {
  const db = openTestDatabase(t);
  await createEmployee(db, { username: "anna", password });

  await assert.rejects(createEmployee(db, { username: "ANNA", password }), {
    name: "EmployeeError",
    message: 'Username "anna" is already taken',
  });
  assert.equal(db.select().from(employees).all().length, 1);
});

test("keeps the record and the username of a deactivated employee", async (t) => {
  const db = openTestDatabase(t);
  const anna = await createEmployee(db, { username: "anna", password });
  const before = new Date();

  deactivateEmployee(db, "anna");

  const [row] = db.select().from(employees).all();
  assert.equal(row?.id, anna.id);
  const { deactivatedAt } = row;
  assert.ok(deactivatedAt && deactivatedAt >= before);
  assert.ok(deactivatedAt <= new Date());
  await assert.rejects(createEmployee(db, { username: "anna", password }), {
    name: "EmployeeError",
    message: 'Username "anna" is already taken',
  });
});

test("a repeated deactivation keeps the time of the first one", async (t) => {
  const db = openTestDatabase(t);
  await createEmployee(db, { username: "anna", password });
  const first = new Date("2026-01-01T08:00:00Z");
  db.update(employees).set({ deactivatedAt: first }).run();

  deactivateEmployee(db, "anna");

  assert.deepEqual(db.select().from(employees).get()?.deactivatedAt, first);
});

test("refuses to change an employee who does not exist", async (t) => {
  const db = openTestDatabase(t);
  const expected = {
    name: "EmployeeError",
    message: 'Employee "anna" does not exist',
  };

  await assert.rejects(
    setPassword(db, { username: "Anna", password }),
    expected,
  );
  assert.throws(() => deactivateEmployee(db, "Anna"), expected);
});

test("a change is undone when the sessions cannot be deleted", async (t) => {
  const db = openTestDatabase(t);
  await createEmployee(db, { username: "anna", password });
  const before = db.select().from(employees).all();
  db.$client.exec("drop table sessions");

  await assert.rejects(
    setPassword(db, { username: "anna", password: "battery horse correct" }),
  );
  assert.throws(() => deactivateEmployee(db, "anna"));

  assert.deepEqual(db.select().from(employees).all(), before);
});

for (const username of ["abc", "a.b_c-9", "a".repeat(32)]) {
  test(`accepts the username "${username}"`, async (t) => {
    const db = openTestDatabase(t);

    const employee = await createEmployee(db, { username, password });

    assert.equal(employee.username, username);
  });
}

for (const username of [
  "",
  "ab",
  "a".repeat(33),
  "anna k",
  " anna",
  "anna\n",
  "anna@shop",
  "анна",
  // The Kelvin sign: its lower-case form is an ordinary "k".
  "\u212Aate",
]) {
  test(`rejects the username ${JSON.stringify(username)}`, async (t) => {
    const db = openTestDatabase(t);

    await assert.rejects(createEmployee(db, { username, password }), {
      name: "EmployeeError",
      message: /^Username must have 3-32 characters/,
    });
    assert.deepEqual(db.select().from(employees).all(), []);
  });
}

for (const [description, accepted] of [
  ["12 characters", "a".repeat(12)],
  ["128 characters", "a".repeat(128)],
  ["only spaces", " ".repeat(12)],
  ["128 emoji", "🔑".repeat(128)],
] as const) {
  test(`accepts a password with ${description}`, async (t) => {
    const db = openTestDatabase(t);

    await createEmployee(db, { username: "anna", password: accepted });
  });
}

for (const [description, rejected] of [
  ["no characters", ""],
  ["11 characters", "a".repeat(11)],
  ["129 characters", "a".repeat(129)],
  ["11 emoji", "🔑".repeat(11)],
] as const) {
  test(`rejects a password with ${description}`, async (t) => {
    const db = openTestDatabase(t);

    await assert.rejects(
      createEmployee(db, { username: "anna", password: rejected }),
      {
        name: "EmployeeError",
        message: "Password must have 12-128 characters",
      },
    );
    assert.deepEqual(db.select().from(employees).all(), []);

    await createEmployee(db, { username: "anna", password });
    await assert.rejects(
      setPassword(db, { username: "anna", password: rejected }),
      {
        name: "EmployeeError",
        message: "Password must have 12-128 characters",
      },
    );
  });
}
