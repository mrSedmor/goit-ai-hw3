import type { RequestHandler } from "express";
import { ApiError } from "../../errors.ts";

/** Refuses every request without a valid session. */
export const authGuard: RequestHandler = () => {
  // There is no way to log in yet, so no request can have a valid session.
  throw new ApiError("unauthenticated", "Authentication is required");
};
