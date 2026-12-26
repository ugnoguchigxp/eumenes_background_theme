/** What faces say and mouths do, and what the body does with it, in numbers alone. */
import { expect, test } from "bun:test";
import { Quaternion } from "three";
import { shapes, weights } from "../scripts/play/acting/faces";
import { feeling } from "../scripts/play/acting/feeling";
import { castOf } from "../scripts/play/acting/index";
import { maker, readModel } from "../scripts/play/acting/people";

const file = `${import.meta.dir}/../scripts/people/people.bin`;
const make = maker(readModel(await Bun.file(file).bytes()));
/** Glad, laughing, surprised, angry, troubled, smirking, sad, relieved, and the two mouths. */
const none = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const only = (one: number) => none.map((_, i) => (i === one ? 1 : 0));

test("a face goes over from what it said to what it says, and calm is its own", () => {
	const at = (how: number) =>
		weights({ feels: { mood: "angry", before: "glad", how } }, 1);
	expect(weights({}, 1)).toEqual(none);
	expect(at(0)).toEqual(only(0));
	expect(at(1)).toEqual(only(3));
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
		weights({ says: { since, long: 2 } }, 7).slice(-2);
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

test("one corner of the mouth goes up in a smirk, and the other stays", () => {
	const person = castOf({ seed: 1 });
	const { at } = make({ ...person, mood: {} });
	const smirk = shapes(make, person)[5]!;
	const up = { left: 0, right: 0 };
	for (let i = 0; i < at.length; i += 3) {
		const [x, y, z] = [at[i]!, at[i + 1]!, at[i + 2]!];
		// (The mouth and the cheeks beside it: under the nose, before the ears.)
		if (y > 1.52 || y < 1.44 || z < 0.1 || Math.abs(x) < 0.015) continue;
		const side = x > 0 ? "left" : "right";
		up[side] = Math.max(up[side], smirk[i + 1]!);
	}
	expect(up.left).toBeGreaterThan(0.004);
	expect(up.right).toBeLessThan(0.4 * up.left);
});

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
