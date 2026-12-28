import assert from "node:assert/strict";
import { test } from "node:test";
import { loadConfig } from "./config.ts";

test("uses defaults when no variables are set", () => {
  assert.deepEqual(loadConfig({}), {
    port: 3000,
    host: "127.0.0.1",
    databasePath: "./data/inventory.db",
    cookieSecure: true,
  });
});

for (const [value, cookieSecure] of [
  ["true", true],
  ["false", false],
] as const) {
  test(`reads COOKIE_SECURE="${value}"`, () => {
    assert.equal(
      loadConfig({ COOKIE_SECURE: value }).cookieSecure,
      cookieSecure,
    );
  });
}

for (const [name, value] of [
  ["PORT", "abc"],
  ["PORT", ""],
  ["PORT", "70000"],
  ["HOST", ""],
  ["DATABASE_PATH", ""],
  ["COOKIE_SECURE", ""],
  ["COOKIE_SECURE", "1"],
  ["COOKIE_SECURE", "False"],
] as const) {
  test(`rejects ${name}="${value}"`, () => {
    assert.throws(() => loadConfig({ [name]: value }), new RegExp(name));
  });
}
