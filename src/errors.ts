import type { ErrorRequestHandler } from "express";

const statusByCode = {
  unauthenticated: 401,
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
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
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
