/** Two who walk side by side, and gestures on the way: how near they are, that they get there at once, and what they do meanwhile. */
import { expect, test } from "bun:test";
import { far, played, wrong } from "./acted.fixture";
import type { Loose } from "./play.fixture";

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
			expect(gap).toBeLessThan(1.3);
		}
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
