import express, { type Express } from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import type { Clock } from "./clock.ts";
import type { AppDatabase } from "./db/database.ts";
import { ApiError, errorHandler } from "./errors.ts";
import { authGuard } from "./features/auth/auth.guard.ts";
import { getMe, login, logout } from "./features/auth/auth.routes.ts";
import {
  getReceiptById,
  postReceipt,
} from "./features/documents/documents.routes.ts";
import { getHealth } from "./features/health/health.routes.ts";
import {
  getProducts,
  patchProduct,
  postProduct,
} from "./features/products/products.routes.ts";

/** Builds the application without listening on a port. */
export function buildApp({
  db,
  clock,
  logger,
  cookieSecure,
}: {
  db: AppDatabase;
  clock: Clock;
  logger: Logger;
  /** Whether the session cookie gets the `Secure` attribute. */
  cookieSecure: boolean;
}): Express {
  const app = express();
  app.use(
    pinoHttp({
      logger,
      // Both headers contain the session token.
      redact: ["req.headers.cookie", 'res.headers["set-cookie"]'],
      customLogLevel: (_req, res, error) =>
        error || res.err || res.statusCode >= 500 ? "error" : "info",
    }),
  );

  // Public routes. They are registered directly on the application, because a
  // separate router would also answer OPTIONS requests before the guard.
  app.get("/health", getHealth);
  app.post("/auth/login", express.json(), login({ db, clock, cookieSecure }));

  // Everything registered after the guard requires a session.
  app.use(authGuard({ db, clock }));
  app.post("/auth/logout", logout({ db, cookieSecure }));
  app.get("/auth/me", getMe);
  app.get("/products", getProducts({ db }));
  app.post("/products", express.json(), postProduct({ db }));
  app.patch("/products/:id", express.json(), patchProduct({ db }));
  app.post("/receipts", express.json(), postReceipt({ db, clock }));
  app.get("/receipts/:id", getReceiptById({ db }));

  app.use(() => {
    throw new ApiError("not_found", "The path does not exist");
  });
  app.use(errorHandler);
  return app;
}
