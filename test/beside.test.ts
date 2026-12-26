/** Two who walk side by side, and gestures on the way: how near they are, that they get there at once, and what they do meanwhile. */
import { expect, test } from "bun:test";
import { far, played, wrong } from "./acted.fixture";
import type { Loose } from "./play.fixture";

type Going = Extract<
	ReturnType<ReturnType<typeof played>["move"]>,
	{ act: "walk" }
>;
const goes = (who: string, to: string, more: Loose = {}): Loose => ({
	do: "walk",
	who,
	to,
	...more,
});
const both = (more: Loose = {}, other: Loose = {}) => [
	goes("ann", "square", other),
	goes("ben", "square-beside", { beside: "ann", ...more }),
];

test("they are side by side all the way, set off nearly at once and are there at once", () => {
	for (const [own, other] of [
		[{}, {}],
		[{ pace: "slow" }, {}],
		[{}, { pace: "slow" }],
	]) {
		const { person, move } = played([both(own, other)]);
		const [ann, ben] = [move("ann", "walk"), move("ben", "walk")];
		expect(Math.abs(ann.from - ben.from)).toBeLessThan(1.2);
		expect(Math.abs(ann.to - ben.to)).toBeLessThan(0.35);
		const [from, to] = [
			Math.max(ann.from, ben.from) + 2,
			Math.min(ann.to, ben.to) - 2,
		];
		expect(to).toBeGreaterThan(from);
		for (let t = from; t < to; t += 0.1) {
			const gap = far(person("ann", t).at, person("ben", t).at);
			expect(gap).toBeGreaterThan(0.5);
			expect(gap).toBeLessThan(1.05);
		}
	}
});

test("nobody goes back for the other where they set out one before the other, nor faster than a quick step, nor by leaps", () => {
	for (const events of [
		both(),
		[
			goes("ben", "square-beside"),
			goes("ann", "square", { beside: "ben", pace: "slow" }),
		],
	]) {
		const { person, move } = played([events]);
		for (const who of ["ann", "ben"]) {
			const { from, to, steps } = move(who, "walk") as Going;
			for (const [i, { pace, gone, when }] of steps.entries()) {
				expect(pace).toBeGreaterThanOrEqual(0);
				expect(gone).toBeGreaterThanOrEqual(steps[i - 1]?.gone ?? 0);
				expect(when).toBeGreaterThan(steps[i - 1]?.when ?? -1);
			}
			const speeds: number[] = [];
			for (let t = from; t < to; t += 0.1) {
				const [a, b] = [person(who, t), person(who, t + 0.1)];
				speeds.push(far(a.at, b.at) / 0.1);
			}
			expect(Math.max(...speeds)).toBeLessThan(2);
			// (From when they go until they stop they never stand still: but whoever is on the inner side of a bend is slow there.)
			const goesOn = speeds.map((it) => it > 0.02);
			const [first, last] = [goesOn.indexOf(true), goesOn.lastIndexOf(true)];
			expect(goesOn.slice(first, last + 1)).not.toContain(false);
		}
	}
});

test("whoever sits is waited for until they have got up, and nobody runs after the other", () => {
	const { person, table } = played(
		[
			[{ do: "sit", who: "ben", on: "veranda-edge-beside" }],
			[goes("ann", "middle"), goes("ben", "middle-beside", { beside: "ann" })],
		],
		{ stage: "temple-veranda", at: { ann: "edge", ben: "edge-beside" } },
	);
	const [ann, ben] = ["ann", "ben"].map((who) =>
		table.people.get(who)!.moves.findLast((it) => it.act === "walk"),
	);
	expect(ann!.from).toBeCloseTo(ben!.from, 6);
	expect(ann!.to).toBeCloseTo(ben!.to, 6);
	for (let t = ann!.from; t < ann!.to; t += 0.1) {
		expect(far(person("ann", t).at, person("ben", t).at)).toBeLessThan(1.2);
		for (const who of ["ann", "ben"])
			expect(
				far(person(who, t).at, person(who, t + 0.1).at) / 0.1,
			).toBeLessThan(2);
	}
});

test("somebody walks beside whoever walks too, and beside nobody else", () => {
	const kinds = (events: Loose[]) => wrong([events]).map(([, kind]) => kind);
	expect(kinds([both()[1]!])).toContain("notWalking");
	expect(kinds([goes("ann", "square", { beside: "ann" })])).not.toEqual([]);
	expect(kinds([goes("ann", "square", { beside: "moon" })])).toContain(
		"missing",
	);
	// (Nor each beside the other: one of them has to lead.)
	expect(
		kinds([
			goes("ann", "square", { beside: "ben" }),
			goes("ben", "square-beside", { beside: "ann" }),
		]),
	).toContain("notWalking");
});

test("what somebody does on the way begins once they have set off, and does not hold them up", () => {
	const alone = played([[goes("ann", "square")]]);
	const { move, person } = played([
		[{ do: "gesture", who: "ann", how: "weep" }, goes("ann", "square")],
	]);
	const [walk, weeps] = [move("ann", "walk"), move("ann", "gesture")];
	expect(walk.to - walk.from).toBeCloseTo(
		alone.move("ann", "walk").to - alone.move("ann", "walk").from,
		9,
	);
	expect(weeps.from).toBeGreaterThan(walk.from);
	expect(weeps.from).toBeLessThan(walk.from + 0.6);
	const during = person("ann", weeps.from + 1);
	expect(during.gesture).toMatchObject({ how: "weep" });
	expect(during.walk).toBeDefined();
});

test("they set off next to each other, and go to where they are so again", () => {
	const kinds = (events: Loose[], at?: Loose) =>
		wrong([events], { at }).map(([, kind]) => kind);
	expect(
		kinds([goes("ann", "tower"), goes("ben", "glasshouse", { beside: "ann" })]),
	).toEqual(["farBeside"]);
	expect(kinds(both(), { ben: "tower" })).toEqual(["farBeside"]);
});
