import type { RequestHandler } from "express";
import { z } from "zod";
import type { Clock } from "../../clock.ts";
import type { AppDatabase } from "../../db/database.ts";
import { ApiError } from "../../errors.ts";
import {
  isPasswordTooLong,
  verifyCredentials,
} from "../employees/employees.ts";
import {
  createSession,
  deleteExpiredSessions,
  deleteSession,
} from "../sessions/sessions.ts";
import { currentEmployee, currentSessionToken } from "./auth.guard.ts";
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
} from "./session-cookie.ts";

const credentialsSchema = z.object({
  username: z.string(),
  password: z.string().refine((password) => !isPasswordTooLong(password)),
});

/** Expects a parsed JSON body. */
export function login({
  db,
  clock,
  cookieSecure,
}: {
  db: AppDatabase;
  clock: Clock;
  cookieSecure: boolean;
}): RequestHandler {
  return async (req, res) => {
    const credentials = credentialsSchema.safeParse(req.body);
    if (!credentials.success) {
      throw new ApiError(
        "invalid_request",
        "Expected a JSON object with a username and a password of at most 128 characters",
      );
    }
    const loggedIn = await verifyCredentials(
      db,
      credentials.data,
      (tx, employee) => {
        const now = clock();
        const token = createSession(tx, employee.id, now);
        // The new session replaces the previous one in the same browser.
        const previousToken = readSessionCookie(req);
        if (previousToken) deleteSession(tx, previousToken);
        deleteExpiredSessions(tx, now);
        return { employee, token };
      },
    );
    if (!loggedIn) {
      throw new ApiError(
        "invalid_credentials",
        "Username or password is incorrect",
      );
    }
    setSessionCookie(res, loggedIn.token, { secure: cookieSecure });
    res.json(loggedIn.employee);
  };
}

export function logout({
  db,
  cookieSecure,
}: {
  db: AppDatabase;
  cookieSecure: boolean;
}): RequestHandler {
  return (req, res) => {
    deleteSession(db, currentSessionToken(req));
    clearSessionCookie(res, { secure: cookieSecure });
    res.status(204).end();
  };
}

export const getMe: RequestHandler = (req, res) => {
  res.json(currentEmployee(req));
};
