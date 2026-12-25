/** What faces say and mouths do, and what the body does with it, in numbers alone. */
import { expect, test } from "bun:test";
import { Quaternion } from "three";
import { shapes, weights } from "../scripts/play/acting/faces";
import { feeling } from "../scripts/play/acting/feeling";
import { castOf } from "../scripts/play/acting/index";
import { maker, readModel } from "../scripts/play/acting/people";

const file = `${import.meta.dir}/../scripts/people/people.bin`;
const make = maker(readModel(await Bun.file(file).bytes()));
/** Glad, laughing, surprised, angry, troubled, and the two mouths. */
const none = [0, 0, 0, 0, 0, 0, 0];

test("a face goes over from what it said to what it says, and calm is its own", () => {
	const at = (how: number) =>
		weights({ feels: { mood: "angry", before: "glad", how } }, 1);
	expect(weights({}, 1)).toEqual(none);
	expect(at(0)).toEqual([1, 0, 0, 0, 0, 0, 0]);
	expect(at(1)).toEqual([0, 0, 0, 1, 0, 0, 0]);
	const [glad, , , angry] = at(0.5);
	expect(glad! + angry!).toBeCloseTo(1);
	expect(angry).toBeWithin(0.2, 0.8);
	const calmed = weights(
		{ feels: { mood: "calm", before: "troubled", how: 1 } },
		1,
	);
	expect(calmed).toEqual(none);
});

test("a mouth goes only while something is said, and the same whenever it is looked at", () => {
	const mouth = (since: number) =>
		weights({ says: { since, long: 2 } }, 7).slice(5);
	expect(mouth(0)).toEqual([0, 0]);
	expect(mouth(2)).toEqual([0, 0]);
	const through = Array.from({ length: 40 }, (_, i) => mouth(0.1 + i / 24));
	const open = through.map(([it]) => it!);
	expect(Math.max(...open)).toBeGreaterThan(0.6);
	expect(Math.min(...open)).toBeLessThan(0.1);
	expect(mouth(0.7)).toEqual(mouth(0.7));
});

test.each([{ seed: 1 }, { seed: 12, sex: -1, age: 85 }, { seed: 5, age: 6 }])(
	"every mood and either mouth changes the face of %o",
	(who) => {
		const all = shapes(make, castOf(who));
		expect(all.length).toBe(none.length);
		for (const shape of all) {
			expect(shape.every(Number.isFinite)).toBe(true);
			const most = shape.reduce((far, it) => Math.max(far, Math.abs(it)), 0);
			expect(most).toBeWithin(0.0005, 0.03);
		}
	},
);

test("the body stirs while a face changes, less with full hands, and is still again after", () => {
	const still = new Quaternion();
	const bent = (how: number, busy = 0) =>
		feeling({ mood: "surprised", before: "calm", how }, 3, busy)?.chest.angleTo(
			still,
		) ?? 0;
	expect(bent(0)).toBeCloseTo(0);
	expect(bent(0.4)).toBeGreaterThan(0.1);
	expect(bent(0.4, 1)).toBeWithin(0.02, bent(0.4));
	expect(bent(0.999)).toBeLessThan(0.01);
	expect(bent(1)).toBe(0);
	expect(
		feeling({ mood: "calm", before: "glad", how: 0.5 }, 3, 0),
	).toBeUndefined();
});
