import type { RequestHandler } from "express";
import { z } from "zod";
import type { AppDatabase } from "../../db/database.ts";
import { ApiError } from "../../errors.ts";
import {
  isPasswordTooLong,
  verifyCredentials,
} from "../employees/employees.ts";
import { createSession } from "../sessions/sessions.ts";
import { currentEmployee } from "./auth.guard.ts";
import { setSessionCookie } from "./session-cookie.ts";

const credentialsSchema = z.object({
  username: z.string(),
  password: z.string().refine((password) => !isPasswordTooLong(password)),
});

/** Expects a parsed JSON body. */
export function login({
  db,
  cookieSecure,
}: {
  db: AppDatabase;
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
    const employee = await verifyCredentials(db, credentials.data);
    if (!employee) {
      throw new ApiError(
        "invalid_credentials",
        "Username or password is incorrect",
      );
    }
    const token = createSession(db, employee.id);
    setSessionCookie(res, token, { secure: cookieSecure });
    res.json(employee);
  };
}

export const getMe: RequestHandler = (req, res) => {
  res.json(currentEmployee(req));
};
