import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type { AppDatabase } from "../../db/database.ts";
import { employees } from "../employees/employees.table.ts";
import type { Employee } from "../employees/employees.ts";
import { sessions } from "./sessions.table.ts";

/** The longest life of a session, counted from login. */
export const maxSessionAgeMs = 12 * 60 * 60 * 1000;

/** Starts a session and returns its token. Only the client keeps the token. */
export function createSession(db: AppDatabase, employeeId: number): string {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  db.insert(sessions)
    .values({
      tokenHash: hashToken(token),
      employeeId,
      createdAt: now,
      lastActivityAt: now,
    })
    .run();
  return token;
}

/** Finds the employee whose session has this token. */
export function findSessionEmployee(
  db: AppDatabase,
  token: string,
): Employee | undefined {
  return db
    .select({ id: employees.id, username: employees.username })
    .from(sessions)
    .innerJoin(employees, eq(employees.id, sessions.employeeId))
    .where(eq(sessions.tokenHash, hashToken(token)))
    .get();
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
