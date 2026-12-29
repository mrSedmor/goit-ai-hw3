import { and, eq, inArray } from "drizzle-orm";
import type { AppDatabase, DatabaseOrTransaction } from "../../db/database.ts";
import { ApiError } from "../../errors.ts";
import { employees } from "../employees/employees.table.ts";
import type { Employee } from "../employees/employees.ts";
import { products } from "../products/products.table.ts";
import { fromThousandths, toThousandths } from "../products/quantity.ts";
import { documents, movements } from "./documents.table.ts";

export type NewDocument = {
  documentNumber: string | null;
  comment: string | null;
  /** Each product at most once, with at most three decimal places. */
  lines: { productId: number; quantity: number }[];
};

export type Document = {
  id: number;
  documentNumber: string | null;
  comment: string | null;
  createdAt: Date;
  employee: Employee;
  lines: {
    productId: number;
    sku: string;
    name: string;
    unit: string;
    quantity: number;
  }[];
};

/**
 * Records the receipt as a whole. Throws `invalid_request` when a product does
 * not exist or its unit does not allow the quantity.
 */
export function recordReceipt(
  db: AppDatabase,
  input: NewDocument,
  { employee, now }: { employee: Employee; now: Date },
): Document {
  return db.transaction(
    (tx) => {
      checkLines(tx, input.lines);
      const { id } = tx
        .insert(documents)
        .values({
          type: "receipt",
          documentNumber: input.documentNumber,
          comment: input.comment,
          employeeId: employee.id,
          createdAt: now,
        })
        .returning({ id: documents.id })
        .get();
      tx.insert(movements)
        .values(
          input.lines.map(({ productId, quantity }) => ({
            documentId: id,
            productId,
            quantityThousandths: toThousandths(quantity),
          })),
        )
        .run();
      return getReceipt(tx, id);
    },
    { behavior: "immediate" },
  );
}

/** Returns the receipt with the current SKUs and names, or throws `not_found`. */
export function getReceipt(db: DatabaseOrTransaction, id: number): Document {
  const document = db
    .select({
      id: documents.id,
      documentNumber: documents.documentNumber,
      comment: documents.comment,
      createdAt: documents.createdAt,
      employee: { id: employees.id, username: employees.username },
    })
    .from(documents)
    .innerJoin(employees, eq(employees.id, documents.employeeId))
    .where(and(eq(documents.id, id), eq(documents.type, "receipt")))
    .get();
  if (!document) throw receiptNotFound();
  const lines = db
    .select({
      productId: products.id,
      sku: products.sku,
      name: products.name,
      unit: products.unit,
      quantityThousandths: movements.quantityThousandths,
    })
    .from(movements)
    .innerJoin(products, eq(products.id, movements.productId))
    .where(eq(movements.documentId, id))
    .all()
    .map(({ quantityThousandths, ...line }) => ({
      ...line,
      quantity: fromThousandths(quantityThousandths),
    }));
  return { ...document, lines };
}

/** Checks the rules that depend on the products. */
function checkLines(
  db: DatabaseOrTransaction,
  lines: NewDocument["lines"],
): void {
  const units = new Map(
    db
      .select({ id: products.id, unit: products.unit })
      .from(products)
      .where(
        inArray(
          products.id,
          lines.map((line) => line.productId),
        ),
      )
      .all()
      .map(({ id, unit }) => [id, unit]),
  );
  for (const { productId, quantity } of lines) {
    const unit = units.get(productId);
    if (!unit) {
      throw new ApiError(
        "invalid_request",
        `Product ${productId} does not exist`,
      );
    }
    if (unit === "pcs" && !Number.isInteger(quantity)) {
      throw new ApiError(
        "invalid_request",
        `The quantity of product ${productId} must be a whole number, because its unit is pcs`,
      );
    }
  }
}

export function receiptNotFound(): ApiError {
  return new ApiError("not_found", "The receipt does not exist");
}
