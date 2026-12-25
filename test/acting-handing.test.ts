/** Two of differing builds hand things to each other and open them, in numbers alone. */
import { expect, test } from "bun:test";
import {
	carriedOff,
	extremes,
	handingOn,
	measured,
	onTable,
	openingUp,
	pairs,
	type Thing,
	type Worst,
} from "./acting-two.fixture";

/** The palm within a centimetre of its grip, no wrist that leaps, and no jolt where a thing changes hands. */
function sound(worst: Worst, pair: number) {
	expect({ pair, palm: worst.palm < 0.01 }).toEqual({ pair, palm: true });
	expect({ pair, wrist: worst.wrist <= 0.03 }).toEqual({ pair, wrist: true });
	expect({ pair, swap: worst.swap < 0.01 }).toEqual({ pair, swap: true });
}

test.each(["peach", "baby"] satisfies Thing[])(
	"twenty pairs hand the %s to and fro with their palms on it",
	(what) => {
		const where = { one: "here", two: "beside", [what]: "here" };
		for (const [i, pair] of pairs.entries())
			sound(measured(pair, handingOn(what), where), i);
	},
);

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
