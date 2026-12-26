/** Fetches the letters that hands write with (../../algorithms/writing), each file once. scripts/letters.ts makes them. */
import { type Letters, readLetters, signsIn } from "../../algorithms/writing";

/** (A bundler finds them by these very lines.) */
const files = {
	neat: new URL("./assets/neat.bin?no-inline", import.meta.url),
	quick: new URL("./assets/quick.bin?no-inline", import.meta.url),
};
type Name = keyof typeof files;
const others = { neat: "quick", quick: "neat" } as const;

const had = new Map<Name, Promise<Letters>>();
function fetched(name: Name) {
	const own =
		had.get(name) ??
		(async () => {
			const answer = await fetch(files[name]);
			if (!answer.ok) throw new Error(`${name} letters: ${answer.status}`);
			return readLetters(new Uint8Array(await answer.arrayBuffer()));
		})();
	had.set(name, own);
	// (What failed may go well the next time.)
	own.catch(() => had.delete(name));
	return own;
}

/** All that is needed to write these words: what a hand has no letter for is taken from the other. */
export async function lettersFor(name: Name, words: string): Promise<Letters> {
	const own = await fetched(name);
	const without = signsIn(words).filter((it) => !own.has(it));
	if (!without.length) return own;
	const other = await fetched(others[name]);
	return new Map([
		...own,
		...without.flatMap((it) => {
			const letter = other.get(it);
			return letter ? [[it, letter] as const] : [];
		}),
	]);
}
