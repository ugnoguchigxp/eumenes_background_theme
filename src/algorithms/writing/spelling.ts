/** Which signs words are written with, where there are not letters for all of them. */
import type { Letters } from "./letters";

/** What stands for a sign that nobody here can write, as printers have it. */
const NONE = "〓";
const isSeen = (sign: string) => sign.trim() !== "";
/** The same sign as most have it, as those of half its width. */
const plainer = (sign: string) => sign.normalize("NFKC");
/** All signs that may come to be written for these words: of those one has to have the letters, if there are any. */
export const signsIn = (words: string): string[] => {
	const all = [...words.normalize("NFC")];
	// (Marks that follow a letter are one with it.)
	const other = [...all.map(plainer).join("").normalize("NFC")];
	return [...new Set([...all, ...other, NONE])].filter(isSeen);
};
/** The words in signs that there are letters for, and those that there are none for in any form. */
export function spelt(words: string, letters: Letters) {
	const missing = new Set<string>();
	const near = [...words.normalize("NFC")]
		.map((it) => (!isSeen(it) || letters.has(it) ? it : plainer(it)))
		.join("")
		.normalize("NFC");
	const signs = [...near].flatMap((it) => {
		if (!isSeen(it) || letters.has(it)) return [it];
		// (What only changes the sign before it is not seen itself.)
		if (/[\p{M}\p{Cf}]/u.test(it)) return [];
		missing.add(it);
		return [NONE];
	});
	return { words: signs.join(""), missing: [...missing] };
}
