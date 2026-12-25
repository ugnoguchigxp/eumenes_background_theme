/**
 * A work, and the form of its edits, without what they say of how a work is heard (../../src/play/heard.ts): whoever
 * writes a tale is not troubled with it. It stays in the work as it was, for edits change only what they name.
 */
import type { Work } from "../../src/play";

export const unheard = (work: Work) => ({
	...work,
	sound: undefined,
	cast: work.cast.map((it) => ({ ...it, voice: undefined })),
	scenes: work.scenes.map(({ beats, ...scene }) => ({
		...scene,
		sound: undefined,
		beats: beats.map((beat) => ({
			...beat,
			events: beat.events.map((it) => ({
				...it,
				sounds: undefined,
				voice: undefined,
			})),
		})),
	})),
});

type Schema = { [name: string]: unknown };
const HEARD = ["sound", "sounds", "voice"];
/** The schema of a form, without the fields for it, and without what only they used; the shorter it is, the better. */
export function silent(schema: object): object {
	const without = (it: unknown): unknown => {
		if (Array.isArray(it)) return it.map(without);
		if (typeof it !== "object" || it === null) return it;
		// (All of one thing, and nothing said of it: that thing.)
		if ("allOf" in it && Object.keys(it).length === 1) {
			const all = it.allOf as unknown[];
			if (all.length === 1) return without(all[0]);
		}
		// (String literals already require a string.)
		const literal =
			"type" in it &&
			it.type === "string" &&
			(("const" in it && typeof it.const === "string") ||
				("enum" in it &&
					Array.isArray(it.enum) &&
					it.enum.every((value) => typeof value === "string")));
		const own = Object.entries(it).flatMap(
			([name, one]): [string, unknown][] =>
				literal && name === "type"
					? []
					: [
							[
								name,
								name === "properties" ? fields(one as Schema) : without(one),
							],
						],
		);
		return Object.fromEntries(own);
	};
	const fields = (all: Schema) =>
		Object.fromEntries(
			Object.entries(all).flatMap(([name, it]) =>
				HEARD.includes(name) ? [] : [[name, without(it)]],
			),
		);
	const { definitions = {}, ...rest } = without(schema) as Schema & {
		definitions?: Schema;
	};
	const used = new Map<string, unknown>();
	const follow = (it: unknown) => {
		for (const [, name = ""] of JSON.stringify(it).matchAll(
			/"#\/definitions\/([^"]+)"/g,
		)) {
			if (used.has(name)) continue;
			used.set(name, definitions[name]);
			follow(definitions[name]);
		}
	};
	follow(rest);
	const all = JSON.stringify({
		...rest,
		...(used.size && { definitions: Object.fromEntries(used) }),
	});
	// (What Zod calls __schema12 is named more than a hundred times.)
	return JSON.parse(all.replaceAll("__schema", "t")) as object;
}
