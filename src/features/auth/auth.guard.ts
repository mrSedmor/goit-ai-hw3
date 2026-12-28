import type { Request, RequestHandler } from "express";
import type { Clock } from "../../clock.ts";
import type { AppDatabase } from "../../db/database.ts";
import { ApiError } from "../../errors.ts";
import type { Employee } from "../employees/employees.ts";
import { resolveSession } from "../sessions/sessions.ts";
import { readSessionCookie } from "./session-cookie.ts";

const currentEmployees = new WeakMap<Request, Employee>();

/** Refuses every request without a valid session. */
export function authGuard({
  db,
  clock,
}: {
  db: AppDatabase;
  clock: Clock;
}): RequestHandler {
  return (req, _res, next) => {
    const token = readSessionCookie(req);
    const employee = token && resolveSession(db, token, clock());
    if (!employee) {
      throw new ApiError("unauthenticated", "Authentication is required");
    }
    currentEmployees.set(req, employee);
    next();
  };
}

/** The employee who made the request. Works only behind the guard. */
export function currentEmployee(req: Request): Employee {
  const employee = currentEmployees.get(req);
  if (!employee) throw new Error("The route is not behind the auth guard");
  return employee;
}
