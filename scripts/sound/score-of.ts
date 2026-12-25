/**
 * The score of a work, by the name that ../sound.ts goes by, or by the file of its script. One that has no score is
 * heard with its voices, which are chosen (./casting.ts) where its script names none, and with what it names itself.
 */
import { basename, join, relative, resolve } from "node:path";
import { check } from "../../src/play";
import { registered } from "../play/registered";
import { cast, type Cast } from "./casting";
import type { Score } from "./score";
import { scores } from "./scores";
import { writtenIn } from "./written";

const root = join(import.meta.dir, "../..");
/** `script` is the work with a voice for whoever speaks; `chosen` are those that it does not name itself. */
export type Alone = Score & { script: Cast["work"]; chosen: Cast["chosen"] };

export async function scoreOf(asked: string): Promise<Score & Partial<Alone>> {
	if (!asked.endsWith(".json"))
		return Object.hasOwn(scores, asked)
			? scores[asked]!
			: voicesAlone(`scripts/play/tales/${asked}.json`);
	const file = resolve(asked);
	if (!(await Bun.file(file).exists()))
		throw new Error(`there is no script ${asked}`);
	const known = Object.values(scores).find(
		({ work }) => join(root, work) === file,
	);
	return known ?? voicesAlone(relative(root, file));
}

/** What there is to hear of a work by its script alone; `work` is its file, from the root of this repository. */
export async function voicesAlone(work: string): Promise<Alone> {
	const file = Bun.file(join(root, work));
	const name = basename(work, ".json");
	if (!name || !(await file.exists()))
		throw new Error(
			`name the file of a script, or one of these: ${Object.keys(scores).join(", ")}`,
		);
	const out = `verification-reports/sound/${name}`;
	if (Object.values(scores).some((it) => it.out === out && it.work !== work))
		throw new Error(`another work is called ${name}: rename the file`);
	// (A voice takes a while: what cannot be played is told before anything is said.)
	const { work: own, faults } = check(await file.json(), registered);
	if (!own || faults.length)
		throw new Error(
			`${name} cannot be played:\n${faults
				.map(({ of, why, may }) =>
					[of, why, may && `(${may.join(", ")})`].filter(Boolean).join(" "),
				)
				.join("\n")}`,
		);
	const { work: script, chosen } = cast(own);
	const heard = writtenIn(script, { steps: {}, wet: [] });
	return { title: script.title, work, out, sounds: {}, heard, script, chosen };
}
