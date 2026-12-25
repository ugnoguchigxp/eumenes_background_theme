/** What a work may have done with what people wear, and with whoever has fallen flat: in the check and on the clock alone. */
import { expect, test } from "bun:test";
import { registered as real } from "../scripts/play/registered";
import {
	check,
	sceneAt,
	timetables,
	type Registered,
	type StagePlan,
} from "../src/play";
import { beat, body, type Loose } from "./play.fixture";

const mark = (x: number, z: number) => ({
	means: "somewhere",
	at: [x, z] as const,
	spot: [x, z + 0.6] as const,
});
const shot = {
	means: "all of it",
	eye: [0, 1.5, 5],
	to: [0, 1, 0],
	fov: 40,
} as const;
/** Whoever falls flat at `here` lies over `behind`, and across the way from there to `left` and to `right`. */
const floor: StagePlan = {
	version: 1,
	means: "A floor",
	marks: {
		here: mark(0, 0),
		beside: mark(0.95, 0),
		behind: mark(0, -1),
		left: mark(-3, -1),
		right: mark(3, -1),
		corner: { ...mark(3, 0), tight: true },
	},
	ways: [
		{ between: ["here", "beside"] },
		{ between: ["behind", "left"] },
		{ between: ["behind", "right"] },
		{ between: ["beside", "right"] },
		{ between: ["right", "corner"] },
	],
	reach: [["here", "beside"]],
	streams: {},
	shots: { wide: shot, medium: shot, above: shot },
	opening: "wide",
};
const registered: Registered = { ...real, stages: { floor } };
const [one, two] = ["one", "two"];
const usual = { one: "here", two: "beside", necklace: "here", veil: "beside" };

type Scene = { at?: Loose; beats: Loose[][]; seen?: "by-rule" };
/** Scenes that go on one from the other, but where it is said who is where. */
const work = (...scenes: Scene[]) => ({
	format: 2,
	title: "着ける",
	seed: 1,
	cast: [one, two].map((id) => ({ id, name: id, person: {} })),
	props: ["necklace", "veil", "giant-peach"].map((id) => ({
		id,
		name: id,
		prop: id,
	})),
	scenes: scenes.map(({ at, beats, seen }, i) => ({
		id: `s${i}`,
		title: "",
		stage: "floor",
		time: "day",
		...(seen && { seen }),
		begins: at || !i ? { at: at ?? usual } : "as-left",
		beats: beats.map((events, k) =>
			beat(
				`b${i}${k}`,
				...events.map((it, n) => ({ id: `e${i}${k}${n}`, ...it })),
			),
		),
	})),
});
const wrong = (...scenes: Scene[]) =>
	check(work(...scenes), registered).faults.map(({ of, kind }) => [of, kind]);
/** All of it, if there is nothing wrong with it. */
const played = (...scenes: Scene[]) => {
	const judged = check(work(...scenes), registered);
	expect(judged.faults).toEqual([]);
	if (!judged.work) throw new Error("no work");
	return timetables(judged, registered, { bodies: { one: body, two: body } });
};

const takes = { do: "pickUp", who: one, what: "necklace" };
const use = (who: string, what: string, how: string, on?: string) => ({
	do: "use",
	who,
	what,
	how,
	...(on && { on }),
});
const falls = { do: "startle", who: one, how: "flat" };
const walks = (who: string, to: string) => ({ do: "walk", who, to });
const says = (who: string) => ({ do: "say", who, text: "ううっ。" });
const waits = { do: "wait", long: "usual" };

test("what is worn goes from hands to whom it is put on, and into the next scene with them", () => {
	const [first, next] = played(
		{ beats: [[takes], [use(one, "necklace", "put-on", two)]] },
		{ beats: [[waits]] },
	);
	const at = (table: typeof first, second: number) =>
		sceneAt(table!, second).things.get("necklace");
	expect(at(first, first!.from)).not.toHaveProperty("worn");
	expect(at(first, first!.to)).toMatchObject({ worn: two });
	expect(at(next, next!.from)).toMatchObject({ worn: two });
});

test("nothing is worn that is no such thing, nor by whoever has one on or stands too far away", () => {
	const puts = use(one, "necklace", "put-on", two);
	const far = { ...usual, two: "right" };
	const on = { ...usual, necklace: one };
	expect(wrong({ at: far, beats: [[takes], [puts]] })).toHaveLength(1);
	expect(wrong({ beats: [[puts]] })).toHaveLength(1);
	expect(wrong({ at: on, beats: [[takes]] })).toEqual([["e000", "worn"]]);
	expect(wrong({ beats: [[use(one, "veil", "lift")]] })).toHaveLength(1);
	const peach = { one: "here", "giant-peach": one };
	expect(
		wrong({ at: peach, beats: [[use(one, "giant-peach", "put-on")]] }),
	).toHaveLength(1);
	const [table] = played({ at: peach, beats: [[waits]] });
	const scene = sceneAt(table!, table!.from);
	expect(scene.people.get(one)?.holds).toBe("giant-peach");
	expect(scene.things.get("giant-peach")).not.toHaveProperty("worn");
});

test("whoever looks at what somebody has on looks at the thing that they are changed into, in the next scene as well", () => {
	const tables = played(
		{
			at: { one: "here", two: "beside", veil: one },
			beats: [
				[{ do: "look", who: two, at: "veil" }],
				[{ do: "cast", how: "change", on: one, into: "giant-peach" }],
			],
		},
		{ beats: [[waits]] },
	);
	const { looks } = tables.at(-1)!.people.get(two)!;
	expect(looks.at(-1)!.at).toBe("giant-peach");
	expect(tables.at(-1)!.things.has("veil")).toBe(false);
});

test("whoever has fallen flat does nothing more but speak, in this scene and in one that goes on from it", () => {
	const seen = "by-rule";
	const tables = played(
		{ seen, beats: [[falls], [says(one)], [says(two)], [says(one)]] },
		{ seen, beats: [[says(one)]] },
	);
	for (const table of tables) {
		const { startle } = sceneAt(table, table.to).people.get(one)!;
		expect(startle).toMatchObject({ how: "flat" });
		// All of them is seen that is on the ground, and not only where their head was before.
		for (const { of } of table.shots)
			if (of?.heads.some(({ who }) => who === one))
				expect(of.low.map(({ at }) => at[1])).toContain(-1.9);
	}
	const after = (event: Loose) => wrong({ beats: [[falls], [event]] });
	expect(after(walks(one, "beside"))).toEqual([["e010", "lies"]]);
	expect(after({ do: "look", who: one, at: two })).toEqual([["e010", "lies"]]);
	expect(after({ do: "feel", who: one, mood: "glad" })).toEqual([
		["e010", "lies"],
	]);
	// They are up where a scene says anew who is where.
	expect(wrong({ beats: [[falls]] }, { at: usual, beats: [[takes]] })).toEqual(
		[],
	);
});

test("nobody falls flat where there is no room, and nobody walks over whoever lies there or falls", () => {
	const by = (at: string) => ({ one: "here", two: at });
	expect(wrong({ at: { one: "corner" }, beats: [[falls]] })).toEqual([
		["e000", "noRoom"],
	]);
	expect(wrong({ at: by("behind"), beats: [[falls]] })).toEqual([
		["e000", "fallsOn"],
	]);
	const ends = walks(two, "behind");
	expect(wrong({ at: by("left"), beats: [[falls], [ends]] })).toEqual([
		["e010", "liesAt"],
	]);
	expect(wrong({ at: by("left"), beats: [[falls, ends]] })).toEqual([
		["e001", "liesAcross"],
	]);
	const over = walks(two, "right");
	expect(wrong({ at: by("left"), beats: [[falls], [over]] })).toEqual([
		["e010", "liesAcross"],
	]);
	expect(wrong({ at: by("beside"), beats: [[falls], [over]] })).toEqual([]);
	// Whoever goes away themselves before they fall is not in their own way.
	expect(wrong({ at: by("left"), beats: [[over], [falls]] })).toEqual([]);
});
