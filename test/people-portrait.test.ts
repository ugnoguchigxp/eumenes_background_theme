import { expect, test } from "bun:test";
import { settled, short } from "../scripts/people/asked";
import { broken } from "../scripts/people/face-rules";
import { understood } from "../scripts/people/understood";
import { approximate, samples, dimensions } from "./people-portrait.fixture";
import { make, model } from "./people.fixture";

test("portrait inputs reach the fitter and survive saving and reopening", () => {
	const measures = new Set(model.measures.face.map((row) => row.name));
	for (const sample of Object.values(samples)) {
		for (const key of Object.keys(sample.z))
			expect(measures.has(key)).toBe(true);
		const p = approximate(sample);
		expect(p.body).toEqual(sample.body);
		expect(p.look).toMatchObject(sample.look);
		expect(p.hair).toMatchObject(sample.hair);
		expect(p.wear.glasses).toBe(sample.glasses);
		const saved = JSON.stringify(short(p));
		expect(settled(understood(JSON.parse(saved)))).toEqual(p);
		const made = make(p);
		expect(made.at.every(Number.isFinite)).toBe(true);
		expect(broken(made.drawing.sizes)).toEqual([]);
	}
});

test("both outer eye corners stay slightly lower at rest and in a smile", () => {
	const p = approximate(samples.altman!);
	for (const mood of [{}, p.mood, { ...p.mood, smile: 0.14, laugh: 0.318 }]) {
		const { at } = make({ ...p, mood });
		const y = (name: string) => at[model.marks[name]! * 3 + 1]!;
		for (const side of ["l", "r"]) {
			const drop = 1000 * (y(`eyein_${side}`) - y(`eyeout_${side}`));
			expect(drop).toBeGreaterThan(1.5);
			expect(drop).toBeLessThan(4);
		}
	}
});

test("changing the observations moves the drawn mouth and eyebrows with the mesh", () => {
	const sample = samples.altman!;
	const read = (n: number) =>
		make(
			approximate({
				...sample,
				z: { ...sample.z, mouthWidth: n, browHeight: n },
			}),
		);
	const small = read(-1),
		large = read(1);
	expect(large.face.mouthWidth!).toBeGreaterThan(small.face.mouthWidth!);
	expect(large.face.browHeight!).toBeGreaterThan(small.face.browHeight!);
	const a = small.drawing.sizes,
		b = large.drawing.sizes;
	expect(b.mouthHalf - a.mouthHalf).toBeGreaterThan(0.05);
	expect(b.browUp - a.browUp).toBeGreaterThan(0.04);
});

test("the slim figures keep different shoulder lines at nearly the same height", () => {
	const ratios = dimensions();
	for (const key of ["altman", "pichai", "bezos"]) {
		const r = ratios[key]!;
		expect(r.waistWidth).toBeLessThan(0.92);
		expect(r.armThickness).toBeLessThan(0.96);
		expect(r.chestDepth).toBeLessThan(0.96);
		expect(Math.abs(r.height - 1)).toBeLessThan(0.02);
	}
	for (const key of ["altman", "pichai"]) {
		expect(ratios[key]!.shoulderWidth).toBeLessThan(0.92);
		expect(ratios[key]!.neckThickness).toBeLessThan(0.95);
	}
	expect(Math.abs(ratios.bezos!.shoulderWidth - 1)).toBeLessThan(0.04);
	expect(ratios.amodei!.waistWidth).toBeGreaterThan(1.05);
});
