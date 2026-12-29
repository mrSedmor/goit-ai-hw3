import type { RequestHandler } from "express";
import { z } from "zod";
import type { Clock } from "../../clock.ts";
import { countCharacters } from "../../count-characters.ts";
import type { AppDatabase } from "../../db/database.ts";
import { ApiError } from "../../errors.ts";
import { parseId } from "../../parse-id.ts";
import { currentEmployee } from "../auth/auth.guard.ts";
import { isWholeThousandths } from "../products/quantity.ts";
import { getReceipt, receiptNotFound, recordReceipt } from "./documents.ts";

const newDocumentSchema = z.object({
  documentNumber: optionalText(64),
  comment: optionalText(500),
  lines: z
    .array(
      z.object({
        productId: z.int().positive(),
        quantity: z
          .number()
          .positive()
          .max(1_000_000)
          .refine(isWholeThousandths),
      }),
    )
    .min(1)
    .max(100)
    .refine(
      (lines) =>
        new Set(lines.map((line) => line.productId)).size === lines.length,
    ),
});

/** A missing or empty text becomes `null`. */
function optionalText(maxCharacters: number) {
  return z
    .string()
    .trim()
    .refine((text) => countCharacters(text) <= maxCharacters)
    .nullish()
    .transform((text) => text || null);
}

/** Expects a parsed JSON body. */
export function postReceipt({
  db,
  clock,
}: {
  db: AppDatabase;
  clock: Clock;
}): RequestHandler {
  return (req, res) => {
    const input = newDocumentSchema.safeParse(req.body);
    if (!input.success) {
      throw new ApiError(
        "invalid_request",
        "Expected a JSON object with 1-100 lines, each with a different productId and a quantity greater than 0 and at most 1000000 with at most three decimal places, an optional documentNumber of at most 64 characters and an optional comment of at most 500 characters",
      );
    }
    const receipt = recordReceipt(db, input.data, {
      employee: currentEmployee(req),
      now: clock(),
    });
    res.status(201).json(receipt);
  };
}

export function getReceiptById({ db }: { db: AppDatabase }): RequestHandler {
  return (req, res) => {
    const id = parseId(req.params.id);
    // A malformed ID is a missing receipt.
    if (id === undefined) throw receiptNotFound();
    res.json(getReceipt(db, id));
  };
}
