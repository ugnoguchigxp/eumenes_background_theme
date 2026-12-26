import { expect, test } from "bun:test";
import { registered } from "../scripts/play/registered";
import { check, sceneAt, timetables } from "../src/play";
import { body } from "./play.fixture";

type Raw = Readonly<Record<string, unknown>>;
let count = 0;
const beat = (...events: Raw[]) => ({
	id: `b${++count}`,
	events: events.map((it) => ({ id: `e${++count}`, ...it })),
});
/** Two by a river with a bridge that opens, or with another: Ann is at its lever, and a boat of a kind up the river. */
function workOf(
	beats: ReturnType<typeof beat>[],
	{
		like = "bascule-bridge",
		values = {},
		kind = "sail",
		ben = "right-bank",
	}: { like?: string; values?: Raw; kind?: string; ben?: string } = {},
) {
	return {
		format: 2,
		title: "橋",
		seed: 3,
		stages: { here: { name: "川", like, values } },
		cast: [
			{ id: "ann", name: "アン", person: { seed: 1, sex: 1, age: 30 } },
			{ id: "ben", name: "ベン", person: { seed: 2, sex: -1, age: 30 } },
		],
		props: [{ id: "ship", name: "舟", prop: "boat", values: { kind } }],
		scenes: [
			{
				id: "s1",
				title: "川",
				stage: "here",
				time: "day",
				begins: { at: { ann: "left-bank-beside", ben, ship: "upriver" } },
				beats,
			},
		],
	};
}
const lever = (how: "open" | "close") => ({
	do: "use",
	who: "ann",
	what: "drawbridge",
	how,
});
const sails = { do: "drift", what: "ship", along: "towards-us" };
const crosses = { do: "walk", who: "ben", to: "left-bank" };
const kindsOf = (work: unknown) =>
	check(work, registered).faults.map(({ kind }) => kind);

test("a ship with a mast goes through once the bridge is open, and one walks over it once it is shut again", () => {
	const work = workOf([
		beat(lever("open")),
		beat(sails),
		beat(lever("close")),
		beat(crosses),
	]);
	const judged = check(work, registered);
	expect(judged.faults).toEqual([]);
	const [table] = timetables(judged as never, registered, {
		bodies: { ann: body, ben: body },
	});
	const [open, drift, close, walk] = table!.events;
	const goes = (second: number) =>
		sceneAt(table!, second).things.get("drawbridge")!.goes;
	// It takes its time, after the lever has come over: while that does, it is said to be shut.
	expect(open!.to - open!.from).toBeWithin(8, 12);
	const { much } = sceneAt(table!, open!.from + 2.8).things.get("drawbridge")!;
	expect(much).toBeGreaterThan(0.9);
	for (const second of [0, 1, 2, 2.8])
		expect(goes(open!.from + second)).toBe(0);
	expect(goes(open!.from + 5)).toBeWithin(0.1, 0.9);
	for (const second of [
		drift!.from,
		(drift!.from + drift!.to) / 2,
		close!.from,
	])
		expect(goes(second)).toBe(1);
	expect(goes(walk!.from)).toBe(0);
	// Nobody has to stand at the lever with a hand on it all that while.
	const { moves } = table!.people.get("ann")!;
	expect(moves[0]!.to).toBeLessThan(open!.to - 5);
});

test("it does not open under anybody, nobody goes over it while it is open, and no mast goes under it while it is shut", () => {
	expect(kindsOf(workOf([beat(lever("open"))], { ben: "mid-bridge" }))).toEqual(
		["onGap"],
	);
	expect(kindsOf(workOf([beat(lever("open")), beat(crosses)]))).toEqual([
		"overGap",
	]);
	expect(kindsOf(workOf([beat(lever("open"), crosses)]))).toEqual(["overGap"]);
	expect(kindsOf(workOf([beat(sails)]))).toEqual(["isNot"]);
	expect(kindsOf(workOf([beat(lever("open"), sails)]))).toEqual(["isNot"]);
	expect(
		kindsOf(workOf([beat(lever("open")), beat(lever("close"), sails)])),
	).toEqual(["isNot"]);
	expect(kindsOf(workOf([beat(lever("close"))]))).toEqual(["already"]);
});

test("a low boat goes under it as it is, and so it does under a bridge of stone, where no mast ever does", () => {
	expect(kindsOf(workOf([beat(sails)], { kind: "rowing" }))).toEqual([]);
	const stone = { like: "stone-bridge" };
	expect(kindsOf(workOf([beat(sails)], { ...stone, kind: "rowing" }))).toEqual(
		[],
	);
	expect(kindsOf(workOf([beat(sails)], stone))).toEqual(["tooHigh"]);
	// Nor is there anything to open it with.
	expect(kindsOf(workOf([beat(lever("open"))], stone))).toEqual(["missing"]);
});

test("nobody and nothing is on a bridge that is open as a scene begins", () => {
	const begun = (at: Raw, open = true) => {
		const work = workOf([beat({ do: "say", who: "ann", text: "おはよう" })]);
		const [scene] = work.scenes;
		const begins = {
			at: { ...scene!.begins.at, ...at },
			...(open && { are: { drawbridge: "open" } }),
		};
		return kindsOf({ ...work, scenes: [{ ...scene!, begins }] });
	};
	expect(begun({})).toEqual([]);
	expect(begun({ ben: "mid-bridge" }, false)).toEqual([]);
	expect(begun({ ben: "mid-bridge" })).toEqual(["onGap"]);
});

test("two boats are not in each other's way: neither where they lie, nor as they drift", () => {
	const kinds = (at: Raw, beats: ReturnType<typeof beat>[], kind: string) => {
		const work = workOf(beats, { kind });
		const [scene] = work.scenes;
		return kindsOf({
			...work,
			props: [
				...work.props,
				{ id: "other", name: "別の舟", prop: "boat", values: { kind } },
			],
			scenes: [
				{
					...scene!,
					begins: { at: { ...scene!.begins.at, ...at } },
				},
			],
		});
	};
	const back = { do: "drift", what: "other", along: "away-from-us" };
	const quiet = [beat({ do: "wait", long: "short" })];
	const far = { other: "upriver-outbound" };
	const near = { other: "downriver-outbound" };
	expect(kinds(far, quiet, "narrowboat")).toEqual(["afoul"]);
	expect(kinds(near, quiet, "narrowboat")).toEqual([]);
	expect(kinds(near, [beat(sails, back)], "rowing")).toEqual([
		"afoul",
		"afoul",
	]);
	// The other has not come by yet: it lies where this one goes.
	expect(kinds(near, [beat(back)], "rowing")).toEqual(["afoul"]);
	// Past those who watch there is room for both, for nobody sees them there.
	expect(kinds(near, [beat(sails), beat(back)], "rowing")).toEqual([]);
});
