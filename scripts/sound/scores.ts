/** The works that are heard, by the names that ../sound.ts goes by. */
import { momotaro } from "./momotaro";
import type { Score } from "./score";
import { threeCaskets } from "./three-caskets";

export const scores: Readonly<Record<string, Score>> = {
	momotaro,
	"three-caskets": threeCaskets,
};
