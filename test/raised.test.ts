/** Drawings that become flat things: what an SVG path draws, and what that is when it is raised. */
import { expect, test } from "bun:test";
import { faultsOfShape } from "../scripts/models/check";
import {
	drawn,
	meshOf,
	raised,
	scored,
	solid,
	type Drawn,
	type Flat,
	type Mesh,
} from "../src/algorithms/solid";
import { cross, dot, type V } from "../src/algorithms/vector";
import { marks, type Mark } from "../src/things/kit/marks";

const areaOf = (ring: readonly Flat[]) =>
	Math.abs(
		ring.reduce((sum, [a, b], i) => {
			const [c, d] = ring[(i + 1) % ring.length]!;
			return sum + a * d - c * b;
		}, 0) / 2,
	);
const filled = ([outer, ...holes]: Drawn) =>
	holes.reduce((sum, hole) => sum - areaOf(hole), areaOf(outer!));
/** What a shape holds: right only if it is closed, and looks outwards all over. */
function held({ position, index }: Mesh) {
	const at = (i: number): V => [
		position[i * 3]!,
		position[i * 3 + 1]!,
		position[i * 3 + 2]!,
	];
	let sum = 0;
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [0, 1, 2].map((k) => at(index[i + k]!));
		sum += dot(a!, cross(b!, c!)) / 6;
	}
	return sum;
}

test("a path is read as SVG has it: from where it is or from where all begins, run together or not", () => {
	const square: Flat[] = [
		[1, 1],
		[4, 1],
		[4, 3],
		[1, 3],
	];
	for (const path of [
		"M1 1H4V3H1Z",
		"m1,1 3,0 0,2 -3,0z",
		"M1 1h3v2h-3v-2",
		"M1 1L4 1 4 3 1 3 1 1z",
		"M1 1l3-0.0 0 2-3 .0z",
	])
		expect(drawn(path, 0.01)).toEqual([[square]]);
	// A round one of two arcs whose flags stand without a space, and one of four curves.
	for (const path of [
		"M-2 0a2 2 0 014 0 2 2 0 01-4 0z",
		"M-2 0C-2-1.105-1.105-2 0-2S2-1.105 2 0 1.105 2 0 2-2 1.105-2 0z",
	]) {
		const [round, ...others] = drawn(path, 0.001);
		expect(others).toEqual([]);
		expect(areaOf(round![0]!)).toBeCloseTo(Math.PI * 4, 1);
		for (const [x, y] of round![0]!) expect(Math.hypot(x, y)).toBeCloseTo(2, 2);
	}
	expect(areaOf(drawn("M0 0Q1 2 2 0z", 0.001)[0]![0]!)).toBeCloseTo(4 / 3, 2);
});

test("a curve is drawn with few lines, none of them further off than it may be, and a speck in it is no corner", () => {
	const off = 0.03;
	/** How far a place is from the nearest line of a ring. */
	const far = ([x, y]: Flat, ring: readonly Flat[]) =>
		Math.min(
			...ring.map(([a, b], i) => {
				const [c, d] = ring[(i + 1) % ring.length]!;
				const [u, v] = [c - a, d - b];
				const t = ((x - a) * u + (y - b) * v) / (u * u + v * v);
				const on = Math.min(1, Math.max(0, t));
				return Math.hypot(a + u * on - x, b + v * on - y);
			}),
		);
	for (const { layers } of Object.values(marks) as Mark[])
		for (const { path } of layers) {
			const few = drawn(path, off).flat();
			const many = drawn(path, 0.001).flat();
			expect(few.length).toBe(many.length);
			for (const [i, ring] of many.entries())
				expect(
					Math.max(...ring.map((place) => far(place, few[i]!))),
				).toBeLessThan(off * 1.2);
		}
	// A round one takes as many as it has to, and what is straight only its corners.
	const round = drawn("M-2 0a2 2 0 014 0 2 2 0 01-4 0z", off)[0]![0]!;
	expect(round.length).toBeWithin(12, 21);
	expect(drawn("M0 0H4V.01H8V8H0V.02z", off)).toEqual([
		[
			[
				[0, 0],
				[8, 0.01],
				[8, 8],
				[0, 8],
			],
		],
	]);
});

test("what lies in a hole is a piece of its own, and a path that is no such thing is told of", () => {
	const box = (from: number, to: number) =>
		`M${from} ${from}H${to}V${to}H${from}z`;
	const all = drawn(box(0, 10) + box(1, 9) + box(2, 8) + box(20, 21), 0.01);
	expect(all.map((rings) => rings.length)).toEqual([2, 1, 1]);
	expect(all.map(filled)).toEqual([36, 36, 1]);
	expect(() => drawn("M0 0t1 1", 0.01)).toThrow('has "t" in it');
	expect(() => drawn("M0 0L1", 0.01)).toThrow('ends within its "L"');
	expect(() => drawn("M0 0L1 1z", 0.01)).toThrow("draws nothing");
	expect(() => drawn("M0 0H1V1z", 0)).toThrow(RangeError);
});

test("raised, a drawing holds what it covers, less what is taken off its edges", () => {
	const [ring] = drawn("M0 0H10V10H0zM3 3H7V7H3z", 0.01);
	for (const [bevel, least] of [
		[0, 84 * 2],
		[0.2, 84 * 2 - 0.2 * 0.2 * 56 - 0.1],
	] as const) {
		const out = solid();
		raised(out, ring!, [-1, 1], { bevel });
		const shape = meshOf(out);
		expect(faultsOfShape(shape)).toEqual([]);
		expect(held(shape)).toBeLessThanOrEqual(84 * 2 + 1e-6);
		expect(held(shape)).toBeGreaterThan(least - 1e-6);
	}
});

test("a bevel is as wide all along what is straight, however close to its corner one looks", () => {
	const [ring] = drawn("M0 0H10V10H0z", 0.01);
	const out = solid();
	raised(out, ring!, [-1, 1], { bevel: 0.2 });
	const top = out.position.filter(
		(_, i) => out.position[i - (i % 3) + 2] === 1,
	);
	expect(top.length).toBe(4 * 3);
	for (const [i, v] of top.entries())
		if (i % 3 < 2) expect(Math.min(v, 10 - v)).toBeCloseTo(0.2, 6);
});

test.each(Object.entries(marks) as [string, Mark][])(
	"%s: its mark is whole, also where it comes to a point, and stays as it is where colours change",
	(_, { layers }) => {
		for (const { path } of layers)
			for (const ring of drawn(path, 0.02)) {
				const out = solid();
				raised(out, ring, [0, 3], { bevel: 0.25 });
				const shape = meshOf(out);
				expect(faultsOfShape(shape)).toEqual([]);
				const whole = held(shape);
				expect(whole / (filled(ring) * 3)).toBeWithin(0.85, 1.0001);
				const faces = shape.index.length;
				for (const far of [4, 8, 12]) scored(out, [0.6, 0.8, 0], far);
				const cut = meshOf(out);
				expect(cut.index.length).toBeGreaterThanOrEqual(faces);
				expect(faultsOfShape(cut)).toEqual([]);
				expect(held(cut)).toBeCloseTo(whole, 3);
			}
	},
);
