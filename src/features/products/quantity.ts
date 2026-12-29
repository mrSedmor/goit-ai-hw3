// Quantities are stored as whole thousandths of the unit, so sums are exact.

/** Tells whether the quantity has at most three decimal places. */
export function isWholeThousandths(quantity: number): boolean {
  return fromThousandths(toThousandths(quantity)) === quantity;
}

export function toThousandths(quantity: number): number {
  // The product is not always whole, for example 1.001 * 1000.
  return Math.round(quantity * 1000);
}

export function fromThousandths(thousandths: number): number {
  return thousandths / 1000;
}
