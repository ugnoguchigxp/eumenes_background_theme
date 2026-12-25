import { expect, test } from "bun:test";
import { composed, looks, opened } from "../src/parts/garden/compose";
import { plan as garden } from "../src/parts/garden/tour";
import { mostAt, type Sight } from "../src/algorithms/sights";
import { poseFrom } from "../src/places/place";
import { createPlot } from "../src/places/town/street";

/** From 2 m up, 10 m along +x, to what stands there from its feet on, 1 m to either side of it. */
const sight: Sight = { eye: [0, 0], to: [10, 0], up: 2, low: 0, half: 1 };

test("nothing may stand higher than what one looks over it", () => {
	const most = (x: number, z: number, round = 0) =>
		mostAt([sight], x, z, round);
	expect(most(5, 0)).toBeCloseTo(1);
	expect(most(9, 0)).toBeCloseTo(0.2);
	// Beside what one sees, behind the eye and beyond what one looks at it may be as high as it will.
	expect(most(5, 0.6)).toBe(Infinity);
	expect(most(-0.1, 0)).toBe(Infinity);
	expect(most(10.1, 0)).toBe(Infinity);
	// What is so wide reaches in from there.
	expect(most(5, 0.6, 0.2)).toBeCloseTo(1);
	expect(most(-0.1, 0, 0.2)).toBeCloseTo(2);
	expect(mostAt([], 5, 0, 1)).toBe(Infinity);
	expect(mostAt([sight, { ...sight, up: 1 }], 5, 0, 0)).toBeCloseTo(0.5);
});

test("a plot lies straight along x, its lots one after the other and the last again and again", () => {
	const plot = createPlot(
		garden,
		3,
		[
			{ district: "gate", open: 1, set: 0, long: 48 },
			{ district: "pond", open: -1, set: 1, long: 52 },
		],
		[sight],
	);
	const told = [0, 47.9, 48, 99.9, 100, 200].map((s) => {
		const [one] = plot.stretches(s, s + 0.1);
		return [one!.district, one!.open, one!.set];
	});
	expect(told).toEqual([
		["gate", 1, 0],
		["gate", 1, 0],
		["pond", -1, 1],
		["pond", -1, 1],
		["pond", -1, 1],
		["pond", -1, 1],
	]);
	for (const s of [0, 60, 300]) {
		const { x, z, heading } = plot.at(s);
		expect([x, z, heading]).toEqual([s, 0, 0]);
	}
	expect(plot.sights).toEqual([sight]);
});

test("a place is seen from an eye towards what it looks at", () => {
	const { eye, yaw, pitch, walked, roll } = poseFrom([1, 2, 3], [1, 5, 7], 60);
	expect(eye).toEqual([1, 2, 3]);
	expect(yaw).toBeCloseTo(Math.PI / 2);
	expect(pitch).toBeCloseTo(Math.atan2(3, 4));
	expect([walked, roll]).toEqual([60, 0]);
});

test("a garden loses what hides something, and its shore stays", () => {
	for (const set of looks.keys()) {
		const whole = composed(set, 40 + set);
		expect(opened(whole, () => false)).toEqual(whole);
		const half = opened(whole, (right) => right > 0);
		for (const { stones } of [...half.groups, ...half.outside])
			for (const { right } of stones) expect(right).toBeLessThanOrEqual(0);
		for (const { right } of [...half.trees, ...half.bushes, ...half.lanterns])
			expect(right).toBeLessThanOrEqual(0);
		const shores = ({ groups }: typeof whole) =>
			groups.filter(({ shore }) => shore).length;
		expect(shores(half)).toBe(shores(whole));
	}
});
