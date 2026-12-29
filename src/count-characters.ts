/** Counts code points, so that an emoji is not counted as two characters. */
export function countCharacters(text: string): number {
  return Array.from(text).length;
}
