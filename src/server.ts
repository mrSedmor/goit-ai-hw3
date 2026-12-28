import { pino } from "pino";
import { buildApp } from "./app.ts";
import { systemClock } from "./clock.ts";
import { loadConfig } from "./config.ts";
import { openDatabase } from "./db/database.ts";
import { deleteExpiredSessions } from "./features/sessions/sessions.ts";

const logger = pino();

try {
  const config = loadConfig(process.env);
  const db = openDatabase(config.databasePath);
  deleteExpiredSessions(db, systemClock());

  const app = buildApp({
    db,
    clock: systemClock,
    logger,
    cookieSecure: config.cookieSecure,
  });
  const server = app.listen(config.port, config.host, (error) => {
    if (error) fail(error);
    logger.info({ host: config.host, port: config.port }, "Server started");
  });

  const shutDown = (signal: NodeJS.Signals) => {
    logger.info({ signal }, "Server stopping");
    server.close(() => {
      db.$client.close();
      logger.info("Server stopped");
    });
  };
  process.once("SIGINT", shutDown);
  process.once("SIGTERM", shutDown);
} catch (error) {
  fail(error);
}

function fail(error: unknown): never {
  logger.fatal(error, "Server failed to start");
  process.exit(1);
}
