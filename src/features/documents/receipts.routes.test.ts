import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import request from "supertest";
import { buildTestApp, logInNewEmployee } from "../../test-app.ts";

type Api = Awaited<ReturnType<typeof logInNewEmployee>>;
type Line = { productId: number };

async function buildLoggedIn(t: TestContext) {
  const testApp = buildTestApp(t);
  return { ...testApp, api: await logInNewEmployee(testApp, "anna") };
}

async function createProduct(api: Api, sku: string, unit = "kg") {
  const { body } = await api
    .post("/products")
    .send({ sku, name: `Товар ${sku}`, unit })
    .expect(201);
  return body;
}

async function balances(api: Api): Promise<Record<string, number>> {
  const { body } = await api.get("/products").expect(200);
  return Object.fromEntries(
    body.products.map((p: { sku: string; balance: number }) => [
      p.sku,
      p.balance,
    ]),
  );
}

/** Lines keep no guaranteed order. */
function sortLines<T extends { lines: Line[] }>(document: T): T {
  const lines = document.lines.toSorted((a, b) => a.productId - b.productId);
  return { ...document, lines };
}

test("an employee records a receipt with several products and opens it", async (t) => {
  const { api, advanceTime } = await buildLoggedIn(t);
  const tea = await createProduct(api, "TEA", "pcs");
  const rice = await createProduct(api, "RICE", "kg");
  await createProduct(api, "MILK", "l");
  const { body: me } = await api.get("/auth/me").expect(200);
  advanceTime(1234);

  const { body } = await api
    .post("/receipts")
    .send({
      documentNumber: " ВН-7 ",
      comment: "\nПостачальник\n",
      lines: [
        { productId: rice.id, quantity: 1.25 },
        { productId: tea.id, quantity: 3 },
      ],
    })
    .expect(201);

  assert.equal(typeof body.id, "number");
  assert.deepEqual(sortLines(body), {
    id: body.id,
    documentNumber: "ВН-7",
    comment: "Постачальник",
    createdAt: "2026-01-01T08:00:01.234Z",
    employee: me,
    lines: [
      {
        productId: tea.id,
        sku: "TEA",
        name: "Товар TEA",
        unit: "pcs",
        quantity: 3,
      },
      {
        productId: rice.id,
        sku: "RICE",
        name: "Товар RICE",
        unit: "kg",
        quantity: 1.25,
      },
    ],
  });
  const opened = await api.get(`/receipts/${body.id}`).expect(200);
  assert.deepEqual(sortLines(opened.body), sortLines(body));
  assert.deepEqual(await balances(api), { TEA: 3, RICE: 1.25, MILK: 0 });
});

test("a stock balance is the exact sum of fractional quantities", async (t) => {
  const { api } = await buildLoggedIn(t);
  const rice = await createProduct(api, "RICE");

  for (const [quantity, balance] of [
    [0.1, 0.1],
    [0.2, 0.3],
    [1.001, 1.301],
    [4.35, 5.651],
  ]) {
    await api
      .post("/receipts")
      .send({ lines: [{ productId: rice.id, quantity }] })
      .expect(201);
    assert.deepEqual(await balances(api), { RICE: balance });
  }

  await api
    .patch(`/products/${rice.id}`)
    .send({ name: "Рис" })
    .expect(200, { ...rice, name: "Рис", balance: 5.651 });
});

test("quantities at the limits of the rules are accepted", async (t) => {
  const { api } = await buildLoggedIn(t);

  for (const [unit, quantity] of [
    ["pcs", 1],
    ["pcs", 1_000_000],
    ["kg", 0.001],
    ["l", 999_999.999],
    ["m", 1_000_000],
  ] as const) {
    const sku = `${unit}-${quantity}`;
    const product = await createProduct(api, sku, unit);
    const { body } = await api
      .post("/receipts")
      .send({ lines: [{ productId: product.id, quantity }] })
      .expect(201);
    assert.equal(body.lines[0].quantity, quantity);
    assert.equal((await balances(api))[sku.toUpperCase()], quantity);
  }
});

test("a receipt that breaks a rule responds with 400 and records nothing", async (t) => {
  const { api } = await buildLoggedIn(t);
  const { id: pcs } = await createProduct(api, "TEA", "pcs");
  const { id: kg } = await createProduct(api, "RICE", "kg");
  const valid = { productId: kg, quantity: 1 };
  const unknown = kg + 1;

  for (const body of [
    "",
    '{ "lines": ',
    "[]",
    "{}",
    ...[
      { lines: null },
      { lines: valid },
      { lines: [] },
      { lines: [null] },
      ...[
        0,
        -1,
        0.0001,
        0.0004,
        1.0001,
        999_999.9999,
        1_000_000.001,
        1_000_001,
        "1",
        null,
        undefined,
      ].map((quantity) => ({ lines: [{ productId: kg, quantity }] })),
      // The valid first line is not recorded either.
      { lines: [valid, { productId: pcs, quantity: 1.5 }] },
      { lines: [valid, { productId: pcs, quantity: 0.001 }] },
      { lines: [valid, { productId: kg, quantity: 2 }] },
      ...[unknown, 0, -1, 1.5, `${pcs}`, null, undefined].map((productId) => ({
        lines: [valid, { productId, quantity: 1 }],
      })),
      { lines: [valid], documentNumber: "№".repeat(65) },
      { lines: [valid], documentNumber: 7 },
      { lines: [valid], comment: "🍵".repeat(501) },
      { lines: [valid], comment: 7 },
    ].map((input) => JSON.stringify(input)),
  ]) {
    const response = await api
      .post("/receipts")
      .set("Content-Type", "application/json")
      .send(body);
    assert.equal(response.status, 400, body);
    assert.equal(response.body.error.code, "invalid_request");
  }

  assert.deepEqual(await balances(api), { TEA: 0, RICE: 0 });
  await api.get("/receipts/1").expect(404);
});

test("a receipt has at most 100 lines", async (t) => {
  const { api } = await buildLoggedIn(t);
  const lines: { productId: number; quantity: number }[] = [];
  for (let i = 0; i < 101; i++) {
    const { id } = await createProduct(api, `P-${i}`);
    lines.push({ productId: id, quantity: 1 });
  }

  const refused = await api.post("/receipts").send({ lines }).expect(400);
  assert.equal(refused.body.error.code, "invalid_request");
  assert.ok(Object.values(await balances(api)).every((b) => b === 0));

  const { body } = await api
    .post("/receipts")
    .send({ lines: lines.slice(0, 100) })
    .expect(201);
  assert.equal(body.lines.length, 100);
});

test("the document number and the comment are optional", async (t) => {
  const { api } = await buildLoggedIn(t);
  const { id: productId } = await createProduct(api, "RICE");
  const lines = [{ productId, quantity: 1 }];

  for (const [input, documentNumber, comment] of [
    [{}, null, null],
    [{ documentNumber: "", comment: "" }, null, null],
    [{ documentNumber: " \n", comment: "\t " }, null, null],
    [{ documentNumber: null, comment: null }, null, null],
    [
      {
        documentNumber: ` ${"🍵".repeat(64)} `,
        comment: ` ${"🍵".repeat(500)} `,
      },
      "🍵".repeat(64),
      "🍵".repeat(500),
    ],
  ] as const) {
    const { body } = await api
      .post("/receipts")
      .send({ ...input, lines })
      .expect(201);
    assert.equal(body.documentNumber, documentNumber);
    assert.equal(body.comment, comment);
    await api.get(`/receipts/${body.id}`).expect(200, body);
  }
});

test("two receipts can have the same document number", async (t) => {
  const { api } = await buildLoggedIn(t);
  const { id: productId } = await createProduct(api, "RICE");
  const input = { documentNumber: "7", lines: [{ productId, quantity: 1 }] };

  const { body: first } = await api.post("/receipts").send(input).expect(201);
  const { body: second } = await api.post("/receipts").send(input).expect(201);

  assert.notEqual(first.id, second.id);
  assert.deepEqual(await balances(api), { RICE: 2 });
});

test("the request cannot set the author or the time", async (t) => {
  const { app, db, api } = await buildLoggedIn(t);
  const other = await logInNewEmployee({ app, db }, "borys");
  const { body: anna } = await api.get("/auth/me").expect(200);
  const { body: borys } = await other.get("/auth/me").expect(200);
  const { id: productId } = await createProduct(api, "RICE");

  const { body } = await other
    .post("/receipts")
    .send({
      lines: [{ productId, quantity: 1 }],
      employee: anna,
      employeeId: anna.id,
      createdAt: "2020-01-01T00:00:00.000Z",
    })
    .expect(201);

  assert.deepEqual(body.employee, borys);
  assert.equal(body.createdAt, "2026-01-01T08:00:00.000Z");
  // The author stays the same when another employee opens the receipt.
  await api.get(`/receipts/${body.id}`).expect(200, body);
});

test("an old receipt shows the current name and SKU of a product", async (t) => {
  const { api } = await buildLoggedIn(t);
  const { id: productId } = await createProduct(api, "RICE");
  const { body: receipt } = await api
    .post("/receipts")
    .send({ lines: [{ productId, quantity: 1 }] })
    .expect(201);

  await api
    .patch(`/products/${productId}`)
    .send({ sku: "RICE-2", name: "Рис" })
    .expect(200);

  await api.get(`/receipts/${receipt.id}`).expect(200, {
    ...receipt,
    lines: [{ productId, sku: "RICE-2", name: "Рис", unit: "kg", quantity: 1 }],
  });
});

test("a receipt with an unknown or malformed ID responds with 404", async (t) => {
  const { api } = await buildLoggedIn(t);
  const { id: productId } = await createProduct(api, "RICE");
  const { body } = await api
    .post("/receipts")
    .send({ lines: [{ productId, quantity: 1 }] })
    .expect(201);

  for (const id of [
    `${body.id + 1}`,
    "0",
    `-${body.id}`,
    `0${body.id}`,
    `${body.id}.0`,
    "abc",
    "9".repeat(30),
  ]) {
    await api.get(`/receipts/${id}`).expect(404, {
      error: { code: "not_found", message: "The receipt does not exist" },
    });
  }
});

test("every receipt endpoint responds with 401 without a session", async (t) => {
  const { app } = buildTestApp(t);
  const unauthenticated = {
    error: { code: "unauthenticated", message: "Authentication is required" },
  };

  await request(app)
    .post("/receipts")
    .send({ lines: [{ productId: 1, quantity: 1 }] })
    .expect(401, unauthenticated);
  await request(app).get("/receipts/1").expect(401, unauthenticated);
});
