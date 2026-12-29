import type { RequestHandler } from "express";
import { z } from "zod";
import { countCharacters } from "../../count-characters.ts";
import type { AppDatabase } from "../../db/database.ts";
import { ApiError } from "../../errors.ts";
import { units } from "./products.table.ts";
import {
  changeProduct,
  createProduct,
  listProducts,
  productNotFound,
} from "./products.ts";

const skuSchema = z.string().regex(/^[A-Za-z0-9._/-]{1,32}$/);

const nameSchema = z
  .string()
  .trim()
  .refine((name) => name !== "" && countCharacters(name) <= 200);

const skuAndNameRules =
  "a SKU of 1-32 Latin letters, digits, '.', '_', '-' or '/', a name of 1-200 characters";

const newProductSchema = z.object({
  sku: skuSchema,
  name: nameSchema,
  unit: z.enum(units),
});

const productChangeSchema = z
  .object({
    sku: skuSchema.optional(),
    name: nameSchema.optional(),
    // Refused, not ignored: the unit of a product never changes.
    unit: z.never().optional(),
  })
  .refine(({ sku, name }) => sku !== undefined || name !== undefined);

/** Expects a parsed JSON body. */
export function postProduct({ db }: { db: AppDatabase }): RequestHandler {
  return (req, res) => {
    const input = newProductSchema.safeParse(req.body);
    if (!input.success) {
      throw new ApiError(
        "invalid_request",
        `Expected a JSON object with ${skuAndNameRules} and a unit: ${units.join(", ")}`,
      );
    }
    res.status(201).json(createProduct(db, input.data));
  };
}

/** Expects a parsed JSON body. */
export function patchProduct({ db }: { db: AppDatabase }): RequestHandler {
  return (req, res) => {
    const id = parseProductId(req.params.id);
    const change = productChangeSchema.safeParse(req.body);
    if (!change.success) {
      throw new ApiError(
        "invalid_request",
        `Expected a JSON object with ${skuAndNameRules}, or both. The unit cannot be changed`,
      );
    }
    res.json(changeProduct(db, id, change.data));
  };
}

export function getProducts({ db }: { db: AppDatabase }): RequestHandler {
  return (_req, res) => {
    res.json({ products: listProducts(db) });
  };
}

/** Reads a product ID from the path. A malformed ID is a missing product. */
function parseProductId(text: unknown): number {
  const id = Number(text);
  // The comparison refuses other ways to write a number, for example "01".
  if (!Number.isSafeInteger(id) || id < 1 || String(id) !== text) {
    throw productNotFound();
  }
  return id;
}
