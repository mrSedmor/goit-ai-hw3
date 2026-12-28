import express, { type Express } from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import { errorHandler } from "./errors.ts";
import { authGuard } from "./features/auth/auth.guard.ts";
import { getHealth } from "./features/health/health.routes.ts";

/** Builds the application without listening on a port. */
export function buildApp({ logger }: { logger: Logger }): Express {
  const app = express();
  app.use(
    pinoHttp({
      logger,
      customLogLevel: (_req, res, error) =>
        error || res.err || res.statusCode >= 500 ? "error" : "info",
    }),
  );

  // Public routes. They are registered directly on the application, because a
  // separate router would also answer OPTIONS requests before the guard.
  app.get("/health", getHealth);

  // Everything registered after the guard requires a session.
  app.use(authGuard);

  app.use(errorHandler);
  return app;
}
