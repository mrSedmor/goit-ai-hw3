import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const units = ["pcs", "kg", "l", "m"] as const;

export const products = sqliteTable("products", {
  id: integer().primaryKey(),
  // Always in upper case, so that letter case does not distinguish SKUs.
  sku: text().notNull().unique(),
  name: text().notNull(),
  unit: text({ enum: units }).notNull(),
});
