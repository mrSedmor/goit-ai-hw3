import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { employees } from "../employees/employees.table.ts";

export const sessions = sqliteTable("sessions", {
  // SHA-256 of the token. The token itself is only in the cookie.
  tokenHash: text("token_hash").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  lastActivityAt: integer("last_activity_at", {
    mode: "timestamp_ms",
  }).notNull(),
});
