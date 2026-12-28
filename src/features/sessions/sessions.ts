import { createHash, randomBytes } from "node:crypto";
import { and, eq, lte, not, type SQL, sql } from "drizzle-orm";
import type { AppDatabase, DatabaseOrTransaction } from "../../db/database.ts";
import { employees } from "../employees/employees.table.ts";
import type { Employee } from "../employees/employees.ts";
import { sessions } from "./sessions.table.ts";

/** The longest life of a session, counted from login. */
export const maxSessionAgeMs = 12 * 60 * 60 * 1000;

/** A session ends when this much time has passed since the recorded activity. */
const maxInactivityMs = 60 * 60 * 1000;

/** Activity is recorded only when the previous record is at least this old. */
const activityRecordIntervalMs = 5 * 60 * 1000;

/** Starts a session and returns its token. Only the client keeps the token. */
export function createSession(
  db: DatabaseOrTransaction,
  employeeId: number,
  now: Date,
): string {
  const token = randomBytes(32).toString("base64url");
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

/**
 * Finds the employee whose valid session has this token, and records the
 * activity if the previous record is old enough.
 */
export function resolveSession(
  db: AppDatabase,
  token: string,
  now: Date,
): Employee | undefined {
  const tokenHash = hashToken(token);
  const employee = db
    .select({ id: employees.id, username: employees.username })
    .from(sessions)
    .innerJoin(employees, eq(employees.id, sessions.employeeId))
    .where(and(eq(sessions.tokenHash, tokenHash), not(isExpired(now))))
    .get();
  if (!employee) return undefined;
  db.update(sessions)
    .set({ lastActivityAt: now })
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        lte(sessions.lastActivityAt, before(now, activityRecordIntervalMs)),
      ),
    )
    .run();
  return employee;
}

/** Ends the session with this token, if there is one. */
export function deleteSession(db: DatabaseOrTransaction, token: string): void {
  db.delete(sessions)
    .where(eq(sessions.tokenHash, hashToken(token)))
    .run();
}

/** Ends all sessions of the employee. */
export function deleteEmployeeSessions(
  db: DatabaseOrTransaction,
  employeeId: number,
): void {
  db.delete(sessions).where(eq(sessions.employeeId, employeeId)).run();
}

export function deleteExpiredSessions(
  db: DatabaseOrTransaction,
  now: Date,
): void {
  db.delete(sessions).where(isExpired(now)).run();
}

function isExpired(now: Date): SQL {
  const tooOld = lte(sessions.createdAt, before(now, maxSessionAgeMs));
  const inactive = lte(sessions.lastActivityAt, before(now, maxInactivityMs));
  return sql`(${tooOld} or ${inactive})`;
}

function before(now: Date, ms: number): Date {
  return new Date(now.getTime() - ms);
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
