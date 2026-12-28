import { eq } from "drizzle-orm";
import type { AppDatabase } from "../../db/database.ts";
import { employees } from "./employees.table.ts";
import { hashPassword, verifyPassword } from "./password-hash.ts";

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

/** Finds the employee with this username and password. */
export async function verifyCredentials(
  db: AppDatabase,
  { username, password }: { username: string; password: string },
): Promise<Employee | undefined> {
  const normalized = tryNormalizeUsername(username);
  const employee =
    normalized === undefined
      ? undefined
      : db
          .select()
          .from(employees)
          .where(eq(employees.username, normalized))
          .get();
  if (!employee) {
    // Takes as long as a check, so that the time does not reveal the reason.
    await hashPassword(password);
    return undefined;
  }
  if (!(await verifyPassword(password, employee.passwordHash))) {
    return undefined;
  }
  return { id: employee.id, username: employee.username };
}

function normalizeUsername(username: string): string {
  const normalized = tryNormalizeUsername(username);
  if (normalized === undefined) {
    throw new EmployeeError(
      "Username must have 3-32 characters: Latin letters, digits, '.', '_' or '-'",
    );
  }
  return normalized;
}

/** Returns `undefined` when the username breaks the rules. */
function tryNormalizeUsername(username: string): string | undefined {
  // Check before the conversion: some non-ASCII letters have an ASCII
  // lower-case form.
  return /^[A-Za-z0-9._-]{3,32}$/.test(username)
    ? username.toLowerCase()
    : undefined;
}

function checkPassword(password: string): void {
  if (countCharacters(password) < 12 || isPasswordTooLong(password)) {
    throw new EmployeeError("Password must have 12-128 characters");
  }
}

export function isPasswordTooLong(password: string): boolean {
  return countCharacters(password) > 128;
}

function countCharacters(text: string): number {
  // Count code points, so that an emoji is not counted as two characters.
  return Array.from(text).length;
}
