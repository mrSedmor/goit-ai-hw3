import type { ErrorRequestHandler } from "express";

const statusByCode = {
  invalid_request: 400,
  invalid_credentials: 401,
  unauthenticated: 401,
  not_found: 404,
  sku_taken: 409,
};

type ApiErrorCode = keyof typeof statusByCode;

/** An expected error. Its code and message are sent to the client. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

/** Turns every error into the common format. Register it last. */
export const errorHandler: ErrorRequestHandler = (cause, _req, res, next) => {
  const error = toExpectedError(cause);

  if (error instanceof ApiError && !res.headersSent) {
    const { code, message } = error;
    res.status(statusByCode[code]).json({ error: { code, message } });
    return;
  }

  // The request logger writes this error to the log.
  res.err = error;
  if (res.headersSent) {
    // Too late for an error response: Express closes the connection.
    next(error);
    return;
  }
  res.status(500).json({
    error: { code: "internal_error", message: "Internal server error" },
  });
};

/** Translates the errors that Express reports for a wrong request. */
function toExpectedError(cause: Error): Error {
  if (isBodyError(cause)) {
    return new ApiError("invalid_request", "The request body cannot be read");
  }
  if (isPathError(cause)) {
    return new ApiError("not_found", "The path does not exist");
  }
  return cause;
}

/**
 * Recognizes a path parameter that Express cannot decode, for example "%zz".
 * Express adds the status, so a `URIError` from other code is not hidden.
 */
function isPathError(error: unknown): boolean {
  return error instanceof URIError && "status" in error && error.status === 400;
}

/**
 * Recognizes a body that `express.json()` refused, for example malformed JSON.
 * Do not log or send such an error: it contains the body, maybe a password.
 */
function isBodyError(error: unknown): boolean {
  return (
    error instanceof Error &&
    "expose" in error &&
    error.expose === true &&
    // Only body errors have a type, for example "entity.parse.failed".
    "type" in error
  );
}
