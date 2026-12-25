/**
 * The twenty-two tales in scripts/play/tales: each is told in about three minutes, can be played as it stands, and leaves
 * nobody who watches waiting long for a word.
 */
import { expect, test } from "bun:test";
import { join } from "node:path";
import { registered } from "../scripts/play/registered";
import { feet } from "../scripts/sound/common";
import { scores } from "../scripts/sound/scores";
import { check, lulls, timetables } from "../src/play";
import { stepsIn } from "../src/player";
import { body } from "./play.fixture";

const folder = join(import.meta.dir, "../scripts/play/tales");
const files = [...new Bun.Glob("*.json").scanSync(folder)].sort();
/** Of people who lived or live, or of what was in the news: what is made up has to be told as such. */
const real = [
	"check-for-no-company",
	"coffee-refills",
	"fourth-launch",
	"game-boy-and-proteins",
	"helen-answers",
	"hung-up-on-the-pope",
	"instead-of-a-tip",
	"no-more-cafes",
	"pretending-to-be-human",
	"space-plumber",
	"sugar-water",
	"ten-minute-meeting",
	"tesla-at-sunset",
	"three-baskets-of-pasta",
];

test("there are twenty-two of them, those of real people among them", () => {
	expect(files).toHaveLength(22);
	expect(files).toEqual(expect.arrayContaining(real.map((it) => `${it}.json`)));
});

test.each(files)("%s can be played, without a long silence", async (file) => {
	const judged = check(await Bun.file(join(folder, file)).json(), registered);
	expect(judged.faults).toEqual([]);
	if (!judged.work) throw new Error("no work");
	// (Everybody goes at the same pace: to dress each as they are takes far longer than all the rest.)
	const bodies = Object.fromEntries(
		judged.work.cast.map(({ id }) => [id, body]),
	);
	const tables = timetables(judged, registered, { bodies });
	// (To walk or to lift is no sound either.)
	const heard = tables.map((table) => ({ ...table, people: new Map() }));
	expect(lulls(heard)).toEqual([]);
	expect(tables.at(-1)!.to).toBeWithin(140, 220);
	// Wherever somebody walks, or steps round to face another, their feet are heard.
	const { steps } = scores[file.replace(".json", "")]!.heard;
	const there = stepsIn(judged.work, steps);
	const mute = tables.filter(
		({ stage, people }) =>
			!there[stage] &&
			[...people.values()].some(({ moves }) =>
				moves.some(({ act }) => act === "walk"),
			),
	);
	expect(mute.map(({ scene }) => scene)).toEqual([]);
});

test("feet in a room are heard as its floor is, whichever a work lays there", () => {
	const usual = registered.stages.room!.values!.floorStuff!;
	const floors = "of" in usual ? usual.of : [];
	expect(floors.length).toBeGreaterThan(5);
	const steps = Object.fromEntries(
		Object.entries(feet).map(([on, { name }]) => [on, [name]]),
	);
	const heardOn = (values?: Record<string, string>) =>
		stepsIn(
			{
				stages: {
					own: { name: "own", like: "room", ...(values && { values }) },
				},
				scenes: [{ stage: "own" }],
			} as unknown as Parameters<typeof stepsIn>[0],
			steps,
		).own?.[0];
	for (const floorStuff of floors) {
		expect(steps[floorStuff]).toBeDefined();
		expect([heardOn({ floorStuff })]).toEqual(steps[floorStuff]!);
	}
	expect([heardOn()]).toEqual(steps[String(usual.usual)]!);
});

test.each(real)("%s says at its end what of it is made up", async (name) => {
	const { scenes } = await Bun.file(join(folder, `${name}.json`)).json();
	const last = scenes.at(-1).beats.at(-1).events;
	expect(
		last.find(({ do: does }: { do: string }) => does === "narrate")?.text,
	).toContain("創作");
});
