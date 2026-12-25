/** Who speaks in the works that are kept here (docs/voices.md): each of them with one voice of the theatre's, that nobody else has. */
import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { registered } from "../scripts/play/registered";
import { saidIn } from "../scripts/sound/score";
import { scoreOf, voicesAlone } from "../scripts/sound/score-of";
import { voices } from "../scripts/sound/shelf";
import theater from "../scripts/sound/theater-voices.json" with { type: "json" };
import { check, form, type Work } from "../src/play";

const root = join(import.meta.dir, "../scripts/play");
const files = [
	"momotaro.json",
	...readdirSync(join(root, "tales")).map((it) => `tales/${it}`),
].filter((it) => it.endsWith(".json"));
const works: [string, Work][] = await Promise.all(
	files.map(async (it): Promise<[string, Work]> => [
		it,
		form.parse(await Bun.file(join(root, it)).json()),
	]),
);
/** Works whose voices are in their score (scripts/sound/scores.ts) and not in themselves. */
const scored = [
	"tales/three-caskets.json",
	"tales/pretending-to-be-human.json",
];
/** One person under two names: disguised, or many years later. */
const alike = [
	["huang", "huang-later"],
	["student", "demis"],
	["friend", "friend-later"],
	["sculley", "sculley-old"],
	["odysseus", "beggar"],
	["thor", "bride"],
	["loki", "maid"],
];
const oneOf = (id: string) => alike.find((it) => it.includes(id))?.[0] ?? id;

test("the theatre has twenty voices, by the names that LARM knows them by", () => {
	const ids = theater.voices.map(({ id }) => id);
	expect(new Set(ids).size).toBe(20);
	for (const id of ids)
		expect(voices[id]).toMatchObject({ voice: id, model: "theater-ja" });
	const former = Object.keys(voices).filter((it) => voices[it]!.former);
	expect(Object.keys(voices)).toEqual([...ids, ...former]);
});

test("whoever speaks has a voice of the theatre's, and in one work no two persons have the same", () => {
	const ids = new Set(theater.voices.map(({ id }) => id));
	for (const [file, { cast, scenes, sound }] of works) {
		if (scored.includes(file)) continue;
		const events = scenes.flatMap(({ beats }) =>
			beats.flatMap(({ events }) => events),
		);
		const speak = new Set(
			events.flatMap((it) => (it.do === "say" ? [it.who] : [])),
		);
		const has = new Map([["", sound?.told?.name]]);
		for (const { id, voice } of cast) {
			if (!speak.has(id)) continue;
			const one = oneOf(id);
			expect(has.get(one) ?? voice?.name, `${file} ${id}`).toBe(voice?.name);
			has.set(one, voice?.name);
		}
		for (const [who, voice] of has)
			expect(ids.has(voice ?? ""), `${file} ${who}`).toBe(true);
		expect(new Set(has.values()).size, file).toBe(has.size);
		// (They are the same in all works, so that these are heard as told by one.)
		expect(has.get(""), file).toBe("young-woman-calm");
	}
});

test("a work that names its voices is played as before", () => {
	for (const [file, work] of works)
		expect(check(work, registered).faults, file).toEqual([]);
});

test("a tale that has no score yet can have all its lines said", async () => {
	const { work, out, heard, sounds } = await voicesAlone("on-one-foot");
	expect(sounds).toEqual({});
	expect(out).toBe("verification-reports/sound/on-one-foot");
	const tale = form.parse(await Bun.file(join(root, "../..", work)).json());
	const texts = tale.scenes.flatMap(({ beats }) =>
		beats.flatMap(({ events }) =>
			events.flatMap((it) => ("text" in it ? [it.text] : [])),
		),
	);
	const said = saidIn(tale, heard);
	expect(said.map((it) => it.text)).toEqual(texts);
	for (const { voice } of said) expect(voice.model).toBe("theater-ja");
	for (const none of ["no-such-tale", "../momotaro"])
		await expect(scoreOf(none)).rejects.toThrow("name one of these");
});
