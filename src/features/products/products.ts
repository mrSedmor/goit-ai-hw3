import { and, eq, getTableColumns, ne, sql } from "drizzle-orm";
import type { AppDatabase, DatabaseOrTransaction } from "../../db/database.ts";
import { ApiError } from "../../errors.ts";
import { movements } from "../documents/documents.table.ts";
import { products } from "./products.table.ts";
import { fromThousandths } from "./quantity.ts";

const nameCollator = new Intl.Collator("uk");

type ProductRow = typeof products.$inferSelect;

export type Product = ProductRow & { balance: number };

/** Throws `sku_taken` when another product has the SKU in any letter case. */
export function createProduct(
  db: AppDatabase,
  input: Omit<ProductRow, "id">,
): Product {
  const product = db
    .insert(products)
    .values({ ...input, sku: input.sku.toUpperCase() })
    .onConflictDoNothing({ target: products.sku })
    .returning()
    .get();
  // The types do not show it, but a conflict returns no row.
  if (!product) throw skuTaken();
  // A new product has no movements.
  return { ...product, balance: 0 };
}

/**
 * Changes only the given fields. Throws `not_found`, or `sku_taken` when
 * another product has the SKU in any letter case.
 */
export function changeProduct(
  db: AppDatabase,
  id: number,
  change: { sku?: string | undefined; name?: string | undefined },
): Product {
  const sku = change.sku?.toUpperCase();
  return db.transaction(
    (tx) => {
      const exists = tx
        .select({ id: products.id })
        .from(products)
        .where(eq(products.id, id))
        .get();
      if (!exists) throw productNotFound();
      if (sku !== undefined) {
        const other = tx
          .select({ id: products.id })
          .from(products)
          .where(and(eq(products.sku, sku), ne(products.id, id)))
          .get();
        if (other) throw skuTaken();
      }
      tx.update(products)
        .set({ sku, name: change.name })
        .where(eq(products.id, id))
        .run();
      const product = selectProducts(tx).where(eq(products.id, id)).get();
      if (!product) throw productNotFound();
      return withBalance(product);
    },
    { behavior: "immediate" },
  );
}

/** Returns all products, ordered by name and then by SKU. */
export function listProducts(db: AppDatabase): Product[] {
  // SQLite does not order Cyrillic text correctly.
  return selectProducts(db)
    .all()
    .sort(
      (a, b) =>
        nameCollator.compare(a.name, b.name) || (a.sku < b.sku ? -1 : 1),
    )
    .map(withBalance);
}

/** Selects products with their stock balance, the sum of their movements. */
function selectProducts(db: DatabaseOrTransaction) {
  return db
    .select({
      ...getTableColumns(products),
      balanceThousandths: sql<number>`coalesce(sum(${movements.quantityThousandths}), 0)`,
    })
    .from(products)
    .leftJoin(movements, eq(movements.productId, products.id))
    .groupBy(products.id)
    .$dynamic();
}

function withBalance({
  balanceThousandths,
  ...product
}: ProductRow & { balanceThousandths: number }): Product {
  return { ...product, balance: fromThousandths(balanceThousandths) };
}

function skuTaken(): ApiError {
  return new ApiError("sku_taken", "Another product has this SKU");
}

export function productNotFound(): ApiError {
  return new ApiError("not_found", "The product does not exist");
}
