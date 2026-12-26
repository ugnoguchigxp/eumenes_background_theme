/** Two of differing builds hand things to each other and open them, in numbers alone. */
import { expect, test } from "bun:test";
import { acting } from "../scripts/play/acting/act";
import { made } from "../scripts/play/made";
import type { Around } from "../src/player";
import { drawnBy } from "../src/props/made-drawn";
import {
	carriedOff,
	extremes,
	handingOn,
	measured,
	names,
	onTable,
	openingUp,
	pairs,
	played,
	type Thing,
	type Worst,
} from "./acting-two.fixture";

/** The palm within a centimetre of its grip, no wrist that leaps, and no jolt where a thing changes hands. */
function sound(worst: Worst, pair: number, leap = 0.03, off = 0.01) {
	expect({ pair, palm: worst.palm < off }).toEqual({ pair, palm: true });
	expect({ pair, wrist: worst.wrist <= leap }).toEqual({ pair, wrist: true });
	expect({ pair, swap: worst.swap < 0.01 }).toEqual({ pair, swap: true });
}

/** The twenty pairs by fives, from each of these on: all of them at once take a slow machine too long for one test. */
const fives = [0, 5, 10, 15] as const;
const five = (from: number) =>
	pairs.slice(from, from + 5).map((pair, i) => [from + i, pair] as const);

test.each(
	(["peach", "baby"] satisfies Thing[]).flatMap((what) =>
		fives.map((from) => [what, from] as const),
	),
)(
	"twenty pairs hand the %s to and fro with their palms on it, from the pair %i on",
	(what, from) => {
		const where = { one: "here", two: "beside", [what]: "here" };
		for (const [i, pair] of five(from))
			sound(measured(pair, handingOn(what), where), i);
	},
);

test.each(names)(
	"those who are furthest from the middle hand the %s to and fro, and carry it",
	(what) => {
		const where = { one: "here", two: "beside", [what]: "here" };
		for (const [i, pair] of pairs.slice(0, 5).entries()) {
			// (The handle of a sword lies far to one side of them: a hand goes a longer way there in the same time.)
			const leap = what === "blade" ? 0.04 : 0.035;
			// (Fingers close round a pen, and the palm is a little off it.)
			const off = what === "pen" ? 0.0105 : 0.01;
			sound(measured(pair, handingOn(what), where), i, leap, off);
			// (A pistol turns in the left hand at the moment that it goes down.)
			expect(carriedOff(pair, what, where)).toBeLessThan(
				what === "pistol" ? 0.012 : 0.01,
			);
		}
	},
);

test.each(names)(
	"somebody very short can carry the largest %s, and get it from somebody very tall",
	(name) => {
		const what = `largest-${name}` as const;
		const where = { one: "here", two: "beside", [what]: "here" };
		// (To the handle of a sword it is a longer way, as above.)
		const leap = name === "blade" ? 0.04 : 0.036;
		sound(measured(pairs[0]!, handingOn(what), where), 0, leap);
		// (A stool that is high and stands wide on its legs is too much for them.)
		expect(carriedOff(pairs[0]!, what, where)).toBeLessThan(
			name === "stool" ? 0.022 : name === "pistol" ? 0.012 : 0.01,
		);
	},
);

test("a chest that was handed over is opened by whoever has it now, with their palms on its lid", () => {
	const where = { one: "here", two: "beside", chest: "here" };
	const events = [
		{ do: "pickUp", who: "one", what: "chest" },
		{ do: "give", who: "one", what: "chest", to: "two" },
		{ do: "putDown", who: "two", what: "chest" },
		{ do: "open", who: "two", what: "chest" },
	];
	for (const [i, pair] of pairs.slice(0, 5).entries())
		sound(measured(pair, events, where), i, 0.035);
});

test("one leans anew to a thing of the same name that has another size", () => {
	const s = played(
		pairs[0]!,
		[
			{ do: "pickUp", who: "one", what: "kettle" },
			{ do: "give", who: "one", what: "kettle", to: "two" },
		],
		{ one: "here", two: "beside", kettle: "here" },
	);
	const { from, to } = s.moves
		.get("one")!
		.moves.find(({ act }) => act === "give")!;
	const second = (from + to) / 2;
	const { now, around } = s.at("one", second);
	const having = (wide: number): Around => {
		const it = drawnBy(made.kettle!.make)({ wide });
		return { ...around, prop: () => it };
	};
	const [small, large] = [having(0.14), having(0.26)];
	const act = acting(s.cast.one.built);
	const before = act(now, second, small);
	const after = act(now, second, large);
	expect(after.stance).not.toEqual(before.stance);
	expect(after.stance).toEqual(
		acting(s.cast.one.built)(now, second, large).stance,
	);
});

test.each(["peach", "baby"] satisfies Thing[])(
	"they keep their palms on the %s as they carry it, the wrong way round too",
	(what) => {
		const where = { one: "here", two: "beside", [what]: "here" };
		for (const [i, pair] of pairs.entries())
			expect({ i, on: carriedOff(pair, what, where) < 0.01 }).toEqual({
				i,
				on: true,
			});
	},
);

test.each([
	["on the floor", openingUp, "here"],
	["on a table", onTable, "table"],
])("twenty pairs open the peach %s and take the baby out", (_, events, at) => {
	const where = { one: at, two: "beside", peach: at, baby: "peach" };
	for (const [i, pair] of pairs.entries())
		sound(measured(pair, events, where), i);
});

test("their soles stay where they are put down, however far they differ", () => {
	const { tall, short, old, child } = extremes;
	const where = { one: "here", two: "beside", peach: "here", baby: "peach" };
	for (const pair of [
		[tall, child],
		[old, short],
	] as const)
		expect(measured([...pair], openingUp, where, true).slide).toBeLessThan(
			0.002,
		);
});
