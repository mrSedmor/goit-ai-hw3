import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import request from "supertest";
import { buildTestApp } from "../../test-app.ts";
import { createEmployee } from "../employees/employees.ts";

const skuTaken = {
  error: { code: "sku_taken", message: "Another product has this SKU" },
};

/** Builds the application and an agent with the session of an employee. */
async function buildLoggedIn(t: TestContext) {
  const { app, db } = buildTestApp(t);
  const credentials = { username: "anna", password: "correct horse battery" };
  await createEmployee(db, credentials);
  const response = await request(app)
    .post("/auth/login")
    .send(credentials)
    .expect(200);
  const [cookie = ""] = response.get("Set-Cookie") ?? [];
  const [pair = ""] = cookie.split(";");
  return request.agent(app).set("Cookie", pair);
}

test("an employee creates a product with a stock balance of 0", async (t) => {
  const api = await buildLoggedIn(t);

  const response = await api
    .post("/products")
    .send({ sku: "TEA-1", name: "Чай", unit: "pcs" })
    .expect(201);

  const { id, ...rest } = response.body;
  assert.equal(typeof id, "number");
  assert.deepEqual(rest, {
    sku: "TEA-1",
    name: "Чай",
    unit: "pcs",
    balance: 0,
  });
  const list = await api.get("/products").expect(200);
  assert.deepEqual(list.body, { products: [response.body] });
});

test("product input at the limits of the rules is accepted", async (t) => {
  const api = await buildLoggedIn(t);

  for (const [input, expected] of [
    [{ sku: "a" }, { sku: "A" }],
    [
      { sku: "azAZ09._-/".padEnd(32, "x") },
      { sku: "AZAZ09._-/".padEnd(32, "X") },
    ],
    [{ sku: "N-1", name: "я" }, { name: "я" }],
    [{ sku: "N-2", name: "🍵".repeat(200) }, { name: "🍵".repeat(200) }],
    [{ sku: "N-3", name: ` ${"я".repeat(200)}\n` }, { name: "я".repeat(200) }],
    [{ sku: "U-1", unit: "pcs" }, { unit: "pcs" }],
    [{ sku: "U-2", unit: "kg" }, { unit: "kg" }],
    [{ sku: "U-3", unit: "l" }, { unit: "l" }],
    [{ sku: "U-4", unit: "m" }, { unit: "m" }],
  ]) {
    const { body } = await api
      .post("/products")
      .send({ name: "Чай", unit: "pcs", ...input })
      .expect(201);
    assert.deepEqual({ ...body, ...expected }, body);
  }
});

test("product input that breaks a rule responds with 400 and creates nothing", async (t) => {
  const api = await buildLoggedIn(t);
  const valid = { sku: "TEA-1", name: "Чай", unit: "pcs" };

  for (const body of [
    "",
    '{ "sku": ',
    "[]",
    ...[
      { sku: undefined },
      { sku: 1 },
      { sku: "" },
      { sku: "A".repeat(33) },
      { sku: "TEA 1" },
      { sku: "TEA-1\n" },
      { sku: "ТЕА-1" }, // Cyrillic letters
      { sku: "ſ" }, // Its upper-case form is an ordinary "S".
      { name: undefined },
      { name: 1 },
      { name: " \t\n" },
      { name: "я".repeat(201) },
      { name: "🍵".repeat(201) },
      { unit: undefined },
      { unit: "g" },
      { unit: "KG" },
    ].map((change) => JSON.stringify({ ...valid, ...change })),
  ]) {
    const response = await api
      .post("/products")
      .set("Content-Type", "application/json")
      .send(body);
    assert.equal(response.status, 400, body);
    assert.equal(response.body.error.code, "invalid_request");
  }

  await api.get("/products").expect(200, { products: [] });
});

test("a SKU that is taken in any letter case is refused on creation", async (t) => {
  const api = await buildLoggedIn(t);
  const { body: tea } = await api
    .post("/products")
    .send({ sku: "tea-1", name: "Чай", unit: "pcs" })
    .expect(201);

  for (const sku of ["tea-1", "TEA-1", "Tea-1"]) {
    await api
      .post("/products")
      .send({ sku, name: "Кава", unit: "kg" })
      .expect(409, skuTaken);
  }

  await api.get("/products").expect(200, { products: [tea] });
});

test("two products can have the same name", async (t) => {
  const api = await buildLoggedIn(t);

  for (const sku of ["TEA-1", "TEA-2"]) {
    await api
      .post("/products")
      .send({ sku, name: "Чай", unit: "pcs" })
      .expect(201);
  }
});

test("an employee changes the name, the SKU or both", async (t) => {
  const api = await buildLoggedIn(t);
  const { body: created } = await api
    .post("/products")
    .send({ sku: "TEA-1", name: "Чай", unit: "kg" })
    .expect(201);

  let expected = created;
  for (const [change, result] of [
    [{ name: " Чай чорний " }, { name: "Чай чорний" }],
    [{ sku: "tea-2" }, { sku: "TEA-2" }],
    [
      { sku: "tea-3", name: "Чай зелений" },
      { sku: "TEA-3", name: "Чай зелений" },
    ],
    // The product's own SKU.
    [{ sku: "tea-3", name: "Чай" }, { name: "Чай" }],
  ]) {
    expected = { ...expected, ...result };
    await api
      .patch(`/products/${created.id}`)
      .send(change)
      .expect(200, expected);
    await api.get("/products").expect(200, { products: [expected] });
  }
});

test("a SKU that is taken in any letter case is refused on change", async (t) => {
  const api = await buildLoggedIn(t);
  const { body: tea } = await api
    .post("/products")
    .send({ sku: "TEA-1", name: "Чай", unit: "pcs" })
    .expect(201);
  const { body: coffee } = await api
    .post("/products")
    .send({ sku: "COFFEE-1", name: "Кава", unit: "kg" })
    .expect(201);

  for (const sku of ["TEA-1", "tea-1"]) {
    await api
      .patch(`/products/${coffee.id}`)
      .send({ sku, name: "Кава мелена" })
      .expect(409, skuTaken);
  }

  await api.get("/products").expect(200, { products: [coffee, tea] });
});

test("a change that breaks a rule responds with 400 and changes nothing", async (t) => {
  const api = await buildLoggedIn(t);
  const { body: tea } = await api
    .post("/products")
    .send({ sku: "TEA-1", name: "Чай", unit: "pcs" })
    .expect(201);

  for (const body of [
    "",
    '{ "sku": ',
    "[]",
    "{}",
    '{ "unit": "pcs" }',
    '{ "name": "Кава", "unit": "pcs" }',
    '{ "name": "Кава", "unit": null }',
    '{ "name": "Кава", "sku": "" }',
    '{ "name": "Кава", "sku": null }',
    '{ "name": " ", "sku": "COFFEE-1" }',
    JSON.stringify({ sku: "A".repeat(33) }),
    JSON.stringify({ name: "я".repeat(201) }),
  ]) {
    const response = await api
      .patch(`/products/${tea.id}`)
      .set("Content-Type", "application/json")
      .send(body);
    assert.equal(response.status, 400, body);
    assert.equal(response.body.error.code, "invalid_request");
  }

  await api.get("/products").expect(200, { products: [tea] });
});

test("a change of a product with an unknown or malformed ID responds with 404", async (t) => {
  const api = await buildLoggedIn(t);
  const { body: tea } = await api
    .post("/products")
    .send({ sku: "TEA-1", name: "Чай", unit: "pcs" })
    .expect(201);

  for (const id of [
    `${tea.id + 1}`,
    "0",
    `-${tea.id}`,
    `0${tea.id}`,
    `${tea.id}.0`,
    `${tea.id}e0`,
    `%20${tea.id}`,
    "abc",
    "9".repeat(30),
  ]) {
    // The SKU of another product does not hide that the ID is wrong.
    for (const change of [{ name: "Кава" }, { sku: "TEA-1" }]) {
      const response = await api.patch(`/products/${id}`).send(change);
      assert.equal(response.status, 404, id);
      assert.deepEqual(response.body, {
        error: { code: "not_found", message: "The product does not exist" },
      });
    }
  }

  await api.get("/products").expect(200, { products: [tea] });
});

test("products are ordered by name with Ukrainian collation, then by SKU", async (t) => {
  const api = await buildLoggedIn(t);
  const ordered = [
    ["Z-1", "гак"],
    ["Y-1", "Гвинт"], // Other collations put "ґанок" before it.
    ["X-1", "ґанок"],
    ["W-1", "Ґудзик"],
    ["V-1", "дошка"],
    ["U-1", "Ель"],
    ["T-1", "єнот"],
    ["S-1", "Жито"],
    ["R-1", "изюм"],
    ["Q-1", "Іграшка"],
    ["P-1", "їжак"],
    ["O-1", "Йогурт"],
    ["A-1", "чай"],
    ["A-10", "чай"],
    ["A-2", "чай"],
    ["N-1", "Яблуко"],
  ] as const;

  // An order of creation that matches neither the names nor the SKUs.
  for (let i = 0; i < ordered.length; i++) {
    const [sku, name] = ordered[(i * 7 + 3) % ordered.length] ?? [];
    await api.post("/products").send({ sku, name, unit: "pcs" }).expect(201);
  }

  const { body } = await api.get("/products").expect(200);
  assert.deepEqual(
    body.products.map((p: { sku: string; name: string }) => [p.sku, p.name]),
    ordered,
  );
});

test("every product endpoint responds with 401 without a session", async (t) => {
  const { app } = buildTestApp(t);
  const unauthenticated = {
    error: { code: "unauthenticated", message: "Authentication is required" },
  };

  await request(app).get("/products").expect(401, unauthenticated);
  await request(app)
    .post("/products")
    .send({ sku: "TEA-1", name: "Чай", unit: "pcs" })
    .expect(401, unauthenticated);
  await request(app)
    .patch("/products/1")
    .send({ name: "Чай" })
    .expect(401, unauthenticated);
});

test("an ID with broken percent-encoding responds with 404", async (t) => {
  const api = await buildLoggedIn(t);

  for (const id of ["%", "%zz", "%FF"]) {
    const response = await api.patch(`/products/${id}`).send({ name: "Чай" });
    assert.equal(response.status, 404, id);
    assert.equal(response.body.error.code, "not_found");
  }
});
