import { parseArgs } from "node:util";
import { prettifyError, ZodError } from "zod";
import { loadConfig } from "../../config.ts";
import { type AppDatabase, openDatabase } from "../../db/database.ts";

/**
 * Runs an employee command: reads the username from the arguments, opens the
 * database, and prints the message that `action` returns. On an error, prints
 * it and sets a non-zero exit code.
 */
export async function runEmployeeCommand(
  script: string,
  action: (db: AppDatabase, username: string) => string | Promise<string>,
): Promise<void> {
  try {
    const username = readUsername(script);
    const db = openDatabase(loadConfig(process.env).databasePath);
    try {
      console.log(await action(db, username));
    } finally {
      db.$client.close();
    }
  } catch (error) {
    console.error(`Error: ${describe(error)}`);
    process.exitCode = 1;
  }
}

function describe(error: unknown): string {
  // The message of a configuration error is JSON.
  if (error instanceof ZodError) return prettifyError(error);
  return error instanceof Error ? error.message : String(error);
}

function readUsername(script: string): string {
  const { positionals } = parseArgs({ allowPositionals: true });
  const [username] = positionals;
  if (username === undefined || positionals.length > 1) {
    throw new Error(
      `Expected one argument, the username. Usage: npm run ${script} -- <username>`,
    );
  }
  return username;
}
