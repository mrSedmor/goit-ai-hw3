import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { employees } from "../employees/employees.table.ts";
import { products } from "../products/products.table.ts";

export const documents = sqliteTable("documents", {
  id: integer().primaryKey(),
  type: text({ enum: ["receipt", "issue"] }).notNull(),
  documentNumber: text("document_number"),
  comment: text(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const movements = sqliteTable(
  "movements",
  {
    documentId: integer("document_id")
      .notNull()
      .references(() => documents.id),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id),
    // Whole thousandths of the unit, so that sums are exact. Positive for a
    // receipt, negative for an issue.
    quantityThousandths: integer("quantity_thousandths").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.documentId, table.productId] }),
    index("movements_product_id_document_id_index").on(
      table.productId,
      table.documentId,
    ),
  ],
);
