/** What opens by itself: in the work, on the clock, and with whoever was about to open it. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { check, sceneAt, timetables, type Judgement } from "../src/play";
import { both, palmOf, placed } from "./acting.fixture";
import { middleOf, PICTURE, played } from "./acting-two.fixture";
import { bodies, houseWork, registered } from "./house.fixture";
import { beat, body, type Loose } from "./play.fixture";

const [she, he] = ["grandmother", "grandfather"];
const opens = { id: "x1", do: "comeOpen", what: "peach" };
const back = (who: string, id = "x2") => ({
	id,
	do: "startle",
	who,
	how: "back",
});
/** The house, with this in place of all that is done in it. */
const house = (...beats: Loose[][]) => {
	const work = houseWork();
	work.scenes[0]!.beats = beats.map((events, i) =>
		beat(`c${i}`, ...events),
	) as never;
	return work;
};
const faults = (raw: unknown) => check(raw, registered).faults;
const table = (raw: unknown) =>
	timetables(check(raw, registered) as Judgement, registered, { bodies })[0]!;

test("a thing opens where it lies, with nobody near or with whoever was about to open it", () => {
	const taken = { id: "x3", do: "pickUp", who: she, what: "baby" };
	expect(faults(house([opens], [taken]))).toEqual([]);
	expect(faults(house([{ ...opens, who: she }], [taken]))).toEqual([]);
	const wrong = (...beats: Loose[][]) =>
		faults(house(...beats)).map(({ step, kind }) => [step, kind]);
	expect(wrong([opens], [{ ...opens, id: "x4" }])).toEqual([
		[3, "openAlready"],
	]);
	const lifted = { id: "x5", do: "pickUp", who: she, what: "peach" };
	expect(wrong([lifted], [opens])).toEqual([[3, "held"]]);
	expect(wrong([{ ...opens, what: "baby" }])).toEqual([[3, "shutIn"]]);
	// Whoever puts out their hands to it has to be there, and does nothing else.
	expect(wrong([{ ...opens, who: he }])).toEqual([[4, "apart"]]);
	expect(wrong([{ ...opens, who: "nobody" }])).toEqual([[2, "missing"]]);
	expect(wrong([{ ...opens, who: she }, back(she)])).toEqual([[3, "busy"]]);
});

test("whoever is startled in its beat is startled as it opens, and what is in it is there from then on", () => {
	const reach = body.lifting * body.grasp;
	for (const [who, since] of [
		[undefined, 0],
		[she, reach],
	] as const) {
		const all = table(
			house(
				[{ id: "x0", do: "wait", long: "long" }],
				[{ ...opens, ...(who && { who }) }, back(he!)],
			),
		);
		const began = all.events.find(({ id }) => id === "x1")!.from;
		const { from, to } = all.opens.get("peach")!;
		expect(from).toBeCloseTo(began + since);
		expect(to).toBeCloseTo(from + 1.4);
		expect(all.events.find(({ id }) => id === "x2")!.from).toBeCloseTo(from);
		const now = (t: number) => sceneAt(all, t);
		expect(now(from - 0.01).things.get("baby")).toEqual({ shut: true });
		expect(now(from + 0.01).things.get("baby")).toHaveProperty("at");
		expect(now(from + 0.7).things.get("peach")!.open).toBeCloseTo(0.5);
		expect(now(from + 0.5).people.get(he!)!.startle?.since).toBeCloseTo(0.5);
		const hers = now(from + 0.5).people.get(she!)!;
		expect(hers.lift?.act).toBe(who ? "reach" : undefined);
		expect(hers.startle?.since).toEqual(who ? expect.closeTo(0.5) : undefined);
		if (who) expect(now(from - 0.01).people.get(she!)!.startle).toBeUndefined();
	}
});

test("what has come open goes on as it did in a scene that goes on from there", () => {
	const work = house([opens]);
	const [first] = work.scenes as unknown as [Loose];
	const [before, after] = timetables(
		check(
			{
				...work,
				scenes: [
					first,
					{
						...first,
						id: "s2",
						begins: "as-left",
						beats: [beat("d0", { id: "y1", do: "wait", long: "long" })],
					},
				],
			},
			registered,
		) as Judgement,
		registered,
		{ bodies },
	);
	expect(after!.opens.get("peach")).toEqual(before!.opens.get("peach")!);
	expect(sceneAt(after!, after!.from).things.get("peach")!.open).toBe(1);
});

test("seen by the rule, the picture goes to it and to whoever stands before it", () => {
	const work = house(
		[{ id: "x0", do: "wait", long: "long" }],
		[{ id: "x9", do: "wait", long: "long" }],
		[opens],
	);
	const [scene] = work.scenes as unknown as { seen?: string }[];
	scene!.seen = "by-rule";
	const { shots } = table(work);
	expect(shots.at(-1)!.of!.heads.map(({ who }) => who)).toEqual([she!]);
	expect(shots.at(-1)!.of!.low.length).toBeGreaterThan(0);
});

const people = [
	{ seed: 7, sex: 1, age: 74 },
	{ seed: 22, sex: 1, age: 30, body: { height: 2.4 } },
	{ seed: 21, sex: -1, age: 40, body: { height: -2.4 } },
	{ seed: 23, sex: 1, age: 50, body: { weight: 3 } },
];
test.each([["table"], ["here"]])(
	"hands come near to it, are never on it, and leave it without a leap: at %s",
	(place) => {
		for (const who of people) {
			const s = played(
				[who, people[0]!],
				[{ do: "comeOpen", what: "peach", who: "one" }],
				{ one: place, two: "there", peach: place, baby: "peach" },
			);
			const [move] = s.moves.get("one")!.moves;
			if (move?.act !== "reach") throw new Error("they do not reach for it");
			const palms = both.map((side) => ({
				side,
				palm: palmOf(s.cast.one, side),
			}));
			let last: Vector3[] | undefined;
			const [near, there, quick]: number[][] = [[], [], []];
			for (let t = move.from; t < move.to + PICTURE; t += PICTURE) {
				const { now, around, acted } = s.at("one", t);
				const bones = placed(s.cast.one, acted);
				const hands = palms.map(({ palm }) => middleOf(bones.shape(palm)));
				if (last)
					quick!.push(...hands.map((it, i) => it.distanceTo(last![i]!)));
				last = hands;
				if (!now.lift) continue;
				// Its halves come toward the hands as they part: they are not touched by these either.
				const grips = around.prop("peach").opens!.grips(now.lift.open ?? 0);
				const lies = around.lying("peach", now.lift.lies);
				const off = palms.map(({ side }, i) =>
					new Vector3(...grips[side].palm)
						.applyMatrix4(lies)
						.distanceTo(hands[i]!),
				);
				near!.push(...off);
				if (Math.abs(t - move.has) < PICTURE / 2) there!.push(...off);
			}
			expect(Math.min(...near!)).toBeGreaterThan(0.08);
			expect(there!).toHaveLength(2);
			expect(Math.max(...there!)).toBeLessThan(0.12);
			// (Thrown up, a hand goes as fast as four metres a second.)
			expect(Math.max(...quick!)).toBeLessThan(4 * PICTURE);
		}
	},
	60_000,
);
