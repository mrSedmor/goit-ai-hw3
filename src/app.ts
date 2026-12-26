import express, { type Express } from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import { healthRouter } from "./features/health/health.routes.ts";

/** Builds the application without listening on a port. */
export function buildApp({ logger }: { logger: Logger }): Express {
  const app = express();
  app.use(pinoHttp({ logger }));
  app.use(healthRouter);
  return app;
}
