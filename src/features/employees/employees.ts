import { and, eq, isNull, sql } from "drizzle-orm";
import type { SQLiteUpdateSetSource } from "drizzle-orm/sqlite-core";
import type { AppDatabase, DatabaseOrTransaction } from "../../db/database.ts";
import { deleteEmployeeSessions } from "../sessions/sessions.ts";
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

/**
 * Replaces the password and ends all sessions of the employee, or throws an
 * `EmployeeError`. A deactivated employee stays deactivated.
 */
export async function setPassword(
  db: AppDatabase,
  input: { username: string; password: string },
): Promise<Employee> {
  const username = normalizeUsername(input.username);
  checkPassword(input.password);
  const passwordHash = await hashPassword(input.password);
  return changeAndEndSessions(db, username, { passwordHash });
}

/**
 * Takes access away and ends all sessions of the employee, or throws an
 * `EmployeeError`. Repeating it keeps the time of the first deactivation.
 */
export function deactivateEmployee(
  db: AppDatabase,
  username: string,
): Employee {
  return changeAndEndSessions(db, normalizeUsername(username), {
    deactivatedAt: sql`coalesce(${employees.deactivatedAt}, ${sql.param(new Date(), employees.deactivatedAt)})`,
  });
}

/** Makes the change and deletes the sessions in one transaction. */
function changeAndEndSessions(
  db: AppDatabase,
  username: string,
  change: SQLiteUpdateSetSource<typeof employees>,
): Employee {
  return db.transaction((tx) => {
    const employee = tx
      .update(employees)
      .set(change)
      .where(eq(employees.username, username))
      .returning({ id: employees.id, username: employees.username })
      .get();
    // The types do not show it, but an unknown username returns no row.
    if (!employee) {
      throw new EmployeeError(`Employee "${username}" does not exist`);
    }
    deleteEmployeeSessions(tx, employee.id);
    return employee;
  });
}

/**
 * Finds the active employee with this username and password, and returns the
 * result of `onVerified`. It runs in the transaction that confirms the
 * credentials, so a new password or a deactivation comes either before it or
 * after everything it stores.
 */
export async function verifyCredentials<T>(
  db: AppDatabase,
  { username, password }: { username: string; password: string },
  onVerified: (tx: DatabaseOrTransaction, employee: Employee) => T,
): Promise<T | undefined> {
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
  return db.transaction(
    (tx) => {
      // The employee could change while the hash was computed.
      const verified = tx
        .select({ id: employees.id, username: employees.username })
        .from(employees)
        .where(
          and(
            eq(employees.id, employee.id),
            eq(employees.passwordHash, employee.passwordHash),
            isNull(employees.deactivatedAt),
          ),
        )
        .get();
      return verified && onVerified(tx, verified);
    },
    { behavior: "immediate" },
  );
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
