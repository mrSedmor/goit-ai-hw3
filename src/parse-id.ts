/** Reads an ID from a URL, or returns `undefined` when it is malformed. */
export function parseId(text: unknown): number | undefined {
  const id = Number(text);
  // The comparison refuses other ways to write a number, for example "01".
  return Number.isSafeInteger(id) && id >= 1 && String(id) === text
    ? id
    : undefined;
}
