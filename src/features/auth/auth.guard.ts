import type { Request, RequestHandler } from "express";
import type { Clock } from "../../clock.ts";
import type { AppDatabase } from "../../db/database.ts";
import { ApiError } from "../../errors.ts";
import type { Employee } from "../employees/employees.ts";
import { resolveSession } from "../sessions/sessions.ts";
import { readSessionCookie } from "./session-cookie.ts";

type Authentication = { employee: Employee; sessionToken: string };

const authentications = new WeakMap<Request, Authentication>();

/** Refuses every request without a valid session. */
export function authGuard({
  db,
  clock,
}: {
  db: AppDatabase;
  clock: Clock;
}): RequestHandler {
  return (req, _res, next) => {
    const sessionToken = readSessionCookie(req);
    const employee = sessionToken && resolveSession(db, sessionToken, clock());
    if (!employee) {
      throw new ApiError("unauthenticated", "Authentication is required");
    }
    authentications.set(req, { employee, sessionToken });
    next();
  };
}

/** The employee who made the request. Works only behind the guard. */
export function currentEmployee(req: Request): Employee {
  return authentication(req).employee;
}

/** The token of the session that made the request. Works only behind the guard. */
export function currentSessionToken(req: Request): string {
  return authentication(req).sessionToken;
}

function authentication(req: Request): Authentication {
  const found = authentications.get(req);
  if (!found) throw new Error("The route is not behind the auth guard");
  return found;
}
