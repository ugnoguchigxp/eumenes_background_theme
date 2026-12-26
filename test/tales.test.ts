/**
 * The twenty-seven tales in scripts/play/tales: each is told in about three minutes or in what its story takes, can be
 * played as it stands, and leaves nobody who watches waiting long for a word.
 */
import { expect, test } from "bun:test";
import { join } from "node:path";
import { registered } from "../scripts/play/registered";
import { feet } from "../scripts/sound/common";
import { scores } from "../scripts/sound/scores";
import {
	check,
	lulls,
	sceneAt,
	type Spot,
	type Timetable,
	timetables,
	type Work,
} from "../src/play";
import { stepsIn } from "../src/player";
import { roomFor } from "../src/stages/rooms/plan";
import { body } from "./play.fixture";

const folder = join(import.meta.dir, "../scripts/play/tales");
const files = [...new Bun.Glob("*.json").scanSync(folder)].sort();
/** Of people who lived or live, or of what was in the news: what is made up has to be told as such. */
const real = [
	"check-for-no-company",
	"clever-hans",
	"coffee-refills",
	"five-feeble-blasts",
	"fourth-launch",
	"game-boy-and-proteins",
	"hairy-patients",
	"helen-answers",
	"hung-up-on-the-pope",
	"instead-of-a-tip",
	"no-more-cafes",
	"pretending-to-be-human",
	"space-plumber",
	"sugar-water",
	"ten-minute-meeting",
	"tesla-at-sunset",
	"the-cold-stove",
	"the-fluff-robot",
	"three-baskets-of-pasta",
	"who-remembers-the-speed",
];
/** Seconds that one of them may take. */
const ABOUT_THREE_MINUTES = [140, 220] as const;
/** (Told in three minutes, it came to those who weep, and to the wedding, out of nowhere.) */
const longer: Readonly<Record<string, readonly [number, number]>> = {
	"clever-hans.json": [600, 860],
	"eight-barrels.json": [420, 600],
	"five-feeble-blasts.json": [180, 260],
	"fourth-launch.json": [560, 740],
	"hairy-patients.json": [180, 260],
	"tesla-at-sunset.json": [220, 320],
	"the-fluff-robot.json": [180, 260],
	"thor-the-bride.json": [480, 660],
};

test("there are twenty-eight of them, those of real people among them", () => {
	expect(files).toHaveLength(28);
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
	expect(tables.at(-1)!.to).toBeWithin(
		...(longer[file] ?? ABOUT_THREE_MINUTES),
	);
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
	expect(tables.flatMap((it) => against(it, judged.work!))).toEqual([]);
});

/** Metres behind their mark to which whoever sits down on the ground comes: hair, and hands. */
const SITS = 0.95;
/**
 * Who sits down with a start where there is no room for it: with their back in a wall or a table, or onto a chair, somebody
 * else or what lies there. Which way they face then is how they last turned, and not only how their mark does.
 */
function against(table: Timetable, { scenes, stages }: Work): string[] {
	const scene = scenes.find(({ id }) => id === table.scene)!;
	const own = stages?.[scene.stage];
	const room =
		(own?.like ?? scene.stage) === "room" ? roomFor(own?.values) : undefined;
	return scene.beats
		.flatMap(({ events }) => events)
		.flatMap((event) => {
			if (event.do !== "startle") return [];
			if (event.how !== "down" && event.how !== "slip") return [];
			const { from } = table.events.find(({ id }) => id === event.id)!;
			const { people, things } = sceneAt(table, from + 1);
			const { at, yaw } = people.get(event.who)!;
			const others = [
				...[...people].filter(([id, it]) => id !== event.who && !it.gone),
				...things,
			].flatMap(([, it]) => ("at" in it && it.at ? [it.at] : []));
			const [x, z] = [-Math.sin(yaw), -Math.cos(yaw)];
			const hits = [0.3, 0.45, 0.6, 0.75, SITS].some((far) =>
				[-0.2, 0, 0.2].some((aside) => {
					const to: Spot = [
						at[0] + x * far + z * aside,
						at[1] + z * far - x * aside,
					];
					return (
						(room && room.placed.free(to) < 0.02) ||
						others.some((it) => Math.hypot(it[0] - to[0], it[1] - to[1]) < 0.2)
					);
				}),
			);
			return hits ? [`${table.scene}: ${event.who} (${event.id})`] : [];
		});
}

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
