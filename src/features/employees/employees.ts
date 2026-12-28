import type { AppDatabase } from "../../db/database.ts";
import { employees } from "./employees.table.ts";
import { hashPassword } from "./password-hash.ts";

export type Employee = { id: number; username: string };

/** A broken employee rule. Its message is meant for the server operator. */
export class EmployeeError extends Error {
  override name = "EmployeeError";
}

/** Creates an active employee, or throws an `EmployeeError`. */
export async function createEmployee(
  db: AppDatabase,
  input: { username: string; password: string },
): Promise<Employee> {
  const username = normalizeUsername(input.username);
  checkPassword(input.password);

  const employee = db
    .insert(employees)
    .values({
      username,
      passwordHash: await hashPassword(input.password),
      createdAt: new Date(),
    })
    .onConflictDoNothing({ target: employees.username })
    .returning({ id: employees.id, username: employees.username })
    .get();
  // The types do not show it, but a conflict returns no row.
  if (!employee) {
    throw new EmployeeError(`Username "${username}" is already taken`);
  }
  return employee;
}

function normalizeUsername(username: string): string {
  // Check before the conversion: some non-ASCII letters have an ASCII
  // lower-case form.
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(username)) {
    throw new EmployeeError(
      "Username must have 3-32 characters: Latin letters, digits, '.', '_' or '-'",
    );
  }
  return username.toLowerCase();
}

function checkPassword(password: string): void {
  // Count code points, so that an emoji is not counted as two characters.
  const { length } = Array.from(password);
  if (length < 12 || length > 128) {
    throw new EmployeeError("Password must have 12-128 characters");
  }
}
