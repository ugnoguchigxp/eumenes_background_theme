/** The score of a work, by the name that ../sound.ts goes by. A tale that has none yet is heard with its voices alone. */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { form } from "../../src/play";
import type { Score } from "./score";
import { scores } from "./scores";
import { writtenIn } from "./written";

export async function scoreOf(name: string): Promise<Score> {
	return Object.hasOwn(scores, name) ? scores[name]! : voicesAlone(name);
}

/** What there is to hear of a tale by its script alone: who says what, and nothing else. */
export async function voicesAlone(name: string): Promise<Score> {
	const work = `scripts/play/tales/${name}.json`;
	const file = join(import.meta.dir, "../..", work);
	if (!/^[a-z0-9-]+$/.test(name) || !existsSync(file))
		throw new Error(
			`name one of these, or a tale: ${Object.keys(scores).join(", ")}`,
		);
	const tale = form.parse(await Bun.file(file).json());
	const heard = writtenIn(tale, { steps: {}, wet: [] });
	const out = `verification-reports/sound/${name}`;
	return { title: tale.title, work, out, sounds: {}, heard };
}
