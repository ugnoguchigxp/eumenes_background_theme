/** The works that are judged: those that a measurement of the writing has kept (../write/measure.ts), or one by itself. */
import { basename } from "node:path";
import { check, type Judgement, type Work } from "../../src/play";
import { registered } from "../play/registered";

export type Judged = {
	/** What all that is made for it is kept by: another work, or another request, and it is another. */
	key: string;
	name: string;
	/** What was asked for. */
	text: string;
	/** It was written from nothing. */
	fresh: boolean;
	judged: Judgement;
};
type Measured = {
	results: {
		name: string;
		text: string;
		work?: Work;
		written?: { work: Work };
	}[];
};

/** Of all in the file, or of what is called by one of the names or keys; what cannot be played is left out, and said. */
export async function worksOf(
	path: string,
	only?: readonly string[],
): Promise<Judged[]> {
	const read = (await Bun.file(path).json()) as Measured | Work;
	const results: Measured["results"] =
		"results" in read
			? read.results
			: [
					{
						name: basename(path, ".json"),
						text: read.title,
						written: { work: read },
					},
				];
	return results.flatMap(({ name, text, work: from, written }) => {
		if (!written) return [];
		const hash = Bun.hash(text + JSON.stringify(written.work)).toString(36);
		const key = `${name}-${hash.slice(0, 6)}`;
		if (only && !only.includes(name) && !only.includes(key)) return [];
		const judged = check(written.work, registered);
		if (!judged.work || judged.faults.length) {
			console.error(`${name}: left out, ${judged.faults[0]!.why}`);
			return [];
		}
		return [{ key, name, text, fresh: !from, judged }];
	});
}
