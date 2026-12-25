/** The works that are heard, by the names that ../sound.ts goes by. */
import { momotaro } from "./momotaro";
import type { Score } from "./score";

export const scores: Readonly<Record<string, Score>> = { momotaro };
