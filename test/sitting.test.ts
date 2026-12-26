/** Sitting down and getting up, as a script has it: where one can, what one does there, and when it is over. */
import { expect, test } from "bun:test";
import { made } from "../scripts/play/made";
import { registered } from "../scripts/play/registered";
import {
	check,
	digest,
	edited,
	sceneAt,
	seatOf,
	timetables,
	type Judgement,
	type StagePlan,
	type Work,
} from "../src/play";
import { shelterOf } from "../src/places/railway/halt";
import { createHalt } from "../src/places/railway/route";
import { sightsOf } from "../src/stages/cut";
import { LONG, MIDDLE } from "../src/stages/station-platform/ground";
import { BENCH, stationPlatform } from "../src/stages/station-platform/plan";
import { body } from "./play.fixture";

type Event = Record<string, unknown>;
/** Of a thing that lies somewhere. */
type Lies = { at: [number, number] };
const people = ["ann", "bob"];
/** Events one after the other, each a beat of its own. */
const work = (
	stage: string,
	at: Record<string, string>,
	events: readonly Event[],
	props: Record<string, string | [string, Record<string, unknown>]> = {},
	more: readonly Event[] = [],
) => {
	const beats = (all: readonly Event[], of: string) =>
		all.map((it, i) => ({
			id: `${of}${i}`,
			events: [{ id: `${of}${i}e`, ...it }],
		}));
	const scene = { title: "", stage, time: "day" };
	return {
		format: 2,
		title: "",
		seed: 1,
		cast: people.map((id) => ({ id, name: "", person: {} })),
		props: Object.entries(props).map(([id, it]) => {
			const [prop, values] = [it].flat() as [string, Record<string, unknown>?];
			return { id, name: "", prop, ...(values && { values }) };
		}),
		scenes: [
			{ ...scene, id: "one", begins: { at }, beats: beats(events, "a") },
			...(more.length
				? [{ ...scene, id: "two", begins: "as-left", beats: beats(more, "b") }]
				: []),
		],
	};
};
const faults = (raw: unknown) =>
	check(raw, registered).faults.map(({ kind, of, names }) => [
		kind,
		of,
		...names,
	]);
const played = (raw: unknown) => {
	const judged = check(raw, registered);
	expect(judged.faults).toEqual([]);
	return timetables(judged as typeof judged & { work: Work }, registered, {
		bodies: { ann: body, bob: body },
	});
};

/** All that there is to sit on in the stages, with the mark for it. */
const seats = Object.entries(registered.stages).flatMap(([name, stage]) => [
	...Object.entries(stage.seats ?? {}).map(
		([on, { by }]) => [name, on, by] as const,
	),
	...Object.entries(stage.fixtures ?? {}).flatMap(([on, { prop, by }]) =>
		registered.props[prop]!.sits ? [[name, on, by[0]] as const] : [],
	),
]);
test("stages with seating have at least two places to sit", () => {
	const per = Map.groupBy(seats, ([stage]) => stage);
	expect([...per].map(([stage, { length }]) => [stage, length])).toEqual([
		["old-house", 2],
		["temple-veranda", 4],
		["station-platform", 2],
		["kitchen", 3],
		["room", 2],
		["stone-town", 2],
		["mud-village", 2],
		["log-yard", 2],
		["city-park", 2],
		["farmland", 2],
		["stone-quay", 2],
		["seaside-town", 2],
		["festival-square", 2],
		["stone-bridge", 2],
		["edo-canal", 2],
		["water-town", 2],
		["bascule-bridge", 2],
		["dutch-canal", 2],
		["lily-pond", 2],
		["forest-pond", 2],
	]);
	const told = digest(registered);
	for (const [, on] of seats) expect(told).toContain(`- ${on} (`);
	for (const { marks, seats = {}, places, fixtures } of Object.values(
		registered.stages,
	) as StagePlan[])
		for (const [name, { by }] of Object.entries(seats)) {
			expect(marks[by]).toBeDefined();
			expect(name in { ...marks, ...places, ...fixtures }).toBe(false);
		}
});

test.each(seats)(
	"on the stage %s one sits on %s and gets up again",
	(stage, on, at) => {
		const [table] = played(
			work(stage, { ann: at }, [
				{ do: "sit", who: "ann", on },
				{ do: "say", who: "ann", text: "ああ、つかれた。" },
				{ do: "gesture", who: "ann", how: "bow" },
				{ do: "stand", who: "ann" },
			]),
		);
		const [sat, said, , stood] = table!.events;
		const as = (t: number) => sceneAt(table!, t).people.get("ann")!;
		expect(as(sat!.to + 0.01).sits).toMatchObject({ on, how: 1 });
		expect(as((said!.from + said!.to) / 2).sits).toMatchObject({ how: 1 });
		expect(as(sat!.to + 0.01).walk).toBeUndefined();
		const end = as(stood!.to + 0.01);
		expect(end.sits).toBeUndefined();
		// (They are where they were, and never were anywhere else than before their seat.)
		const mark = registered.stages[stage]!.marks[at]!.at;
		expect(Math.hypot(end.at[0] - mark[0], end.at[1] - mark[1])).toBeLessThan(
			1e-9,
		);
	},
);

test("a stool at a table is drawn up with whoever sits on it, and goes back as they get up", () => {
	const [table] = played(
		work("kitchen", { ann: "dining" }, [
			{ do: "sit", who: "ann", on: "table-stool" },
			{ do: "wait", long: "usual" },
			{ do: "walk", who: "ann", to: "sink" },
		]),
	);
	const [sat, waits, walks] = table!.events;
	const as = (t: number) => {
		const all = sceneAt(table!, t);
		return {
			ann: all.people.get("ann")!,
			stool: (all.things.get("table-stool") as unknown as Lies).at,
		};
	};
	const before = as(sat!.from);
	const [x, z] = [
		before.stool[0] - before.ann.at[0],
		before.stool[1] - before.ann.at[1],
	];
	for (let t = sat!.to - 1; t < waits!.to; t += 0.05) {
		const { ann, stool } = as(t);
		// (So it is under them all the way.)
		expect(stool[0] - ann.at[0]).toBeCloseTo(x, 6);
		expect(stool[1] - ann.at[1]).toBeCloseTo(z, 6);
	}
	expect(as(waits!.to).stool[1]).toBeCloseTo(before.stool[1] + 0.32, 6);
	// (Whoever walks gets up first.)
	const { from } = table!.people
		.get("ann")!
		.moves.find(({ act, from }) => act === "walk" && from >= walks!.from)!;
	expect(from).toBeGreaterThan(walks!.from + 2);
	expect(as(from).ann.sits).toBeUndefined();
	expect(as(from).stool).toEqual(before.stool);
});

test("whoever sits as a scene ends sits on in the next that goes on from it", () => {
	const [, table] = played(
		work(
			"kitchen",
			{ ann: "dining-end" },
			[{ do: "sit", who: "ann", on: "table-stool-end" }],
			{},
			[
				{ do: "wait", long: "usual" },
				{ do: "stand", who: "ann" },
			],
		),
	);
	const { sits, at } = sceneAt(table!, table!.from).people.get("ann")!;
	expect(sits).toMatchObject({ on: "table-stool-end", how: 1, drawn: 1 });
	const stool = sceneAt(table!, table!.from).things.get("table-stool-end");
	expect((stool as unknown as Lies).at[0]).toBeCloseTo(at[0] - 0.35, 6);
});

test("one sits on what somebody has put there, and looks back the way they came", () => {
	const raw = work(
		"river-bank",
		{ ann: "bank", stool: "bank" },
		[{ do: "sit", who: "ann", on: "stool" }],
		{ stool: "stool" },
	);
	played(raw);
	const { scenes } = check(raw, registered) as Judgement;
	const opening = scenes[0]!.opening!;
	const seat = seatOf(
		"stool",
		registered.stages["river-bank"]!,
		opening!,
		() => ({ high: 0.4, ahead: 0 }),
	)!;
	expect(seat.by).toContain("bank");
	expect(seat.back).toBeGreaterThan(0.3);
	// Not on one that is as high as a bar, nor on a barrel.
	const high = work(
		"river-bank",
		{ ann: "bank", stool: "bank" },
		[{ do: "sit", who: "ann", on: "stool" }],
		{ stool: ["stool", { high: 0.6 }] },
	);
	expect(faults(high)).toEqual([["noSeat", "a0e", "stool"]]);
	const barrel = work(
		"river-bank",
		{ ann: "bank", barrel: "bank" },
		[{ do: "sit", who: "ann", on: "barrel" }],
		{ barrel: "barrel" },
	);
	expect(faults(barrel)).toEqual([["noSeat", "a0e", "barrel"]]);
});

test("one sits near the front of what is deep, clear of it as they stand before it, and nobody goes over with it", () => {
	const begins = { ann: "square", seat: "square" };
	const on = (prop: string, ...events: Event[]) =>
		work(
			"stone-square",
			begins,
			[{ do: "sit", who: "ann", on: "seat" }, ...events],
			{ seat: prop },
		);
	const over = { do: "startle", who: "ann", how: "flat" };
	expect(faults(on("chair", over))).toEqual([]);
	for (const prop of ["settle", "sofa", "bed"]) {
		const [table] = played(on(prop));
		const { sits } = sceneAt(table!, table!.to).people.get("ann")!;
		const { size, seats } = made[prop]!.make();
		const behind = sits!.back;
		const [, high, ahead] = seats![0]!;
		expect(sits!.high).toBe(high);
		// (Between their hips and its front there is room for no more than their thighs, and a quilt.)
		const front = Math.min(size[2] / 2, 0.43);
		expect(front - ahead).toBeLessThan(0.32);
		expect(front - ahead).toBeGreaterThan(0.15);
		// (And their heels are not in it.)
		expect(behind + ahead - front).toBeGreaterThan(0.1);
		expect(faults(on(prop, over))).toEqual([["sits", "a1e", "ann", "seat"]]);
		expect(faults(on(prop, { do: "stand", who: "ann" }))).toEqual([]);
	}
});

test("what nobody does who sits is told, with what would mend it", () => {
	const sits = { do: "sit", who: "ann", on: "table-stool" };
	const at = { ann: "dining", bob: "dining-beside" };
	const one = (...events: Event[]) =>
		faults(work("kitchen", at, events, { mug: "mug" }));
	expect(one(sits, sits)).toEqual([["sits", "a1e", "ann", "table-stool"]]);
	expect(one({ do: "stand", who: "ann" })).toEqual([["stands", "a0e", "ann"]]);
	expect(one(sits, { do: "startle", who: "ann", how: "down" })).toEqual([
		["sits", "a1e", "ann", "table-stool"],
	]);
	expect(one(sits, { do: "startle", who: "ann", how: "back" })).toEqual([]);
	// (Its lower end would be in their lap.)
	for (const how of ["bend", "string", "shoot"]) {
		const bent = [
			{ do: "pickUp", who: "ann", what: "bow" },
			...(how === "shoot"
				? [{ do: "use", who: "ann", what: "bow", how: "string" }]
				: []),
			sits,
			{ do: "use", who: "ann", what: "bow", how },
		];
		const raw = work("kitchen", { ...at, bow: "dining" }, bent, { bow: "bow" });
		Object.assign(raw.scenes[0]!.begins, { are: { bow: "unstrung" } });
		expect(faults(raw)).toEqual([
			["sits", `a${bent.length - 1}e`, "ann", "table-stool"],
		]);
	}
	expect(one({ do: "sit", who: "ann", on: "light" })).toEqual([
		["noSeat", "a0e", "light"],
	]);
	expect(one({ do: "sit", who: "ann", on: "sofa" })).toEqual([
		["missing", "a0e", "seat", "sofa"],
	]);
	// Nor on what somebody sits on already; and one goes there first.
	expect(one(sits, { do: "sit", who: "bob", on: "table-stool" })).toEqual([
		["sits", "a1e", "ann", "table-stool"],
	]);
	const far = work("kitchen", { ann: "sink" }, [sits]);
	expect(faults(far)).toEqual([
		["farFrom", "a0e", "ann", "sink", "table-stool"],
	]);
	for (const raw of [
		far,
		work("old-house", { ann: "step" }, [
			{ do: "sit", who: "ann", on: "step-edge" },
			{ do: "startle", who: "ann", how: "down" },
		]),
	]) {
		const [wrong] = check(raw, registered).faults;
		const { work: mended } = edited(
			raw as unknown as Work,
			wrong!.fix,
			registered,
		);
		expect(faults(mended)).toEqual([]);
	}
});

test("whoever sits gets at what is on the table before them, and not at what lies on the ground", () => {
	const table = (at: string) =>
		faults(
			work(
				"kitchen",
				{ ann: "dining", bob: "dining-beside", mug: at },
				[
					{ do: "sit", who: "ann", on: "table-stool" },
					{ do: "pickUp", who: "ann", what: "mug" },
					{ do: "give", who: "ann", what: "mug", to: "bob" },
				],
				{ mug: "mug" },
			),
		);
	for (const at of ["dining", "table-middle", "table-corner"])
		expect(table(at)).toEqual([]);
	const takes = [
		{ do: "sit", who: "ann", on: "bench-seat" },
		{ do: "pickUp", who: "ann", what: "mug" },
	];
	const bench = work(
		"station-platform",
		{ ann: "bench", mug: "bench" },
		takes,
		{ mug: "mug" },
	);
	expect(faults(bench)).toEqual([["sits", "a1e", "ann", "bench-seat"]]);
	const own = work(
		"station-platform",
		{ ann: "bench", mug: "bench-middle" },
		takes,
		{ mug: "mug" },
	);
	expect(faults(own)).toEqual([]);
});

test("whichever station it is, its shelter stands neither over the bench nor in sight of it", () => {
	const sights = sightsOf(stationPlatform, [MIDDLE, 0]);
	for (let seed = 0; seed < 300; seed++) {
		const route = createHalt(seed, "sea", MIDDLE, LONG, sights, BENCH);
		const { left, right } = shelterOf(
			seed,
			route.between(MIDDLE - 1, MIDDLE + 1)[0]!,
		);
		expect(left > MIDDLE + 1.1 || right < MIDDLE - 1.1).toBe(true);
	}
});
