import { parseArgs } from "node:util";
import { prettifyError, ZodError } from "zod";
import { loadConfig } from "../../config.ts";
import { openDatabase } from "../../db/database.ts";
import { createEmployee } from "./employees.ts";
import { readNewPassword } from "./read-password.ts";

try {
  const username = readUsername();
  const db = openDatabase(loadConfig(process.env).databasePath);
  try {
    const password = await readNewPassword();
    const employee = await createEmployee(db, { username, password });
    console.log(`Employee "${employee.username}" created`);
  } finally {
    db.$client.close();
  }
} catch (error) {
  console.error(`Error: ${describe(error)}`);
  process.exitCode = 1;
}

function describe(error: unknown): string {
  // The message of a configuration error is JSON.
  if (error instanceof ZodError) return prettifyError(error);
  return error instanceof Error ? error.message : String(error);
}

function readUsername(): string {
  const { positionals } = parseArgs({ allowPositionals: true });
  const [username] = positionals;
  if (username === undefined || positionals.length > 1) {
    throw new Error(
      "Expected one argument, the username. Usage: npm run employee:create -- <username>",
    );
  }
  return username;
}
