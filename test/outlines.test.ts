/** Outlines that are drawn in, made bolder or slimmer, and become one where they lie over one another. */
import { expect, test } from "bun:test";
import { faultsOfShape } from "../scripts/models/check";
import {
	bordered,
	type Drawn,
	type Flat,
	grown,
	merged,
	pieced,
	meshOf,
	raised,
	solid,
} from "../src/algorithms/solid";

const box = (x: number, y: number, wide: number, high = wide): Flat[] => [
	[x, y],
	[x + wide, y],
	[x + wide, y + high],
	[x, y + high],
];
const areaOf = (ring: readonly Flat[]) =>
	Math.abs(
		ring.reduce((sum, [a, b], i) => {
			const [c, d] = ring[(i + 1) % ring.length]!;
			return sum + a * d - c * b;
		}, 0) / 2,
	);
const filled = ([outer, ...holes]: Drawn) =>
	holes.reduce((sum, hole) => sum - areaOf(hole), areaOf(outer!));

test("a drawing grows by as much on every side, and its holes close by that", () => {
	const frame: Drawn = [box(0, 0, 10), box(3, 3, 4)];
	expect(grown(frame, 0)).toBe(frame);
	const [outer, hole] = grown(frame, 0.5) as [Flat[], Flat[]];
	expect(areaOf(outer)).toBeCloseTo(11 ** 2, 9);
	expect(areaOf(hole)).toBeCloseTo(3 ** 2, 9);
	const [slim, wide] = grown(frame, -0.5) as [Flat[], Flat[]];
	expect(areaOf(slim)).toBeCloseTo(9 ** 2, 9);
	expect(areaOf(wide)).toBeCloseTo(5 ** 2, 9);
});

test("however slim it is to be, a drawing neither goes away nor turns inside out", () => {
	const bone: Drawn = [
		[
			[0, 0],
			[4, 0],
			[4, 1.9],
			[8, 1.9],
			[8, 0],
			[12, 0],
			[12, 4],
			[8, 4],
			[8, 2.1],
			[4, 2.1],
			[4, 4],
			[0, 4],
		],
	];
	for (const by of [-0.05, -0.5, -5]) {
		const [ring] = grown(bone, by) as [Flat[]];
		expect(ring).toHaveLength(12);
		expect(areaOf(ring)).toBeWithin(1, filled(bone));
		// What lies in it is still to the left of its edges, all the way round.
		const waist = ring[3]![1] - ring[8]![1];
		expect(Math.abs(waist)).toBeWithin(0.01, 0.2);
	}
	// A corner that is drawn out does not become a thorn.
	const [thorn] = grown(
		[
			[
				[0, 0],
				[10, 0],
				[0, 0.5],
			],
		],
		0.5,
	) as [Flat[]];
	expect(Math.max(...thorn.map(([x]) => x))).toBeLessThan(10.9);
});

test("what lies over one another becomes one drawing, with the holes that are left", () => {
	expect(merged([[box(0, 0, 2)], [box(5, 0, 2)]])).toHaveLength(2);
	const [pair, ...none] = merged([[box(0, 0, 4)], [box(3, 1, 4)]]);
	expect(none).toEqual([]);
	expect(pair).toHaveLength(1);
	expect(filled(pair!)).toBeCloseTo(16 + 16 - 3, 3);
	// Four bars round a place that none of them covers.
	const bars = [
		[box(0, 0, 10, 2)],
		[box(0, 8, 10, 2)],
		[box(0, 0, 2, 10)],
		[box(8, 0, 2, 10)],
	];
	const [frame, ...rest] = merged(bars);
	expect(rest).toEqual([]);
	expect(frame).toHaveLength(2);
	expect(filled(frame!)).toBeCloseTo(100 - 36, 2);
	// What lies within another is gone; in a hole it stays, by itself.
	expect(merged([[box(0, 0, 9)], [box(3, 3, 2)]])).toHaveLength(1);
	expect(merged([[box(0, 0, 9), box(2, 2, 5)], [box(4, 4, 1)]])).toHaveLength(
		2,
	);
	// One in just the same place twice is there once.
	const [twice, ...no] = merged([[box(0, 0, 4)], [box(0, 0, 4)]]);
	expect(no).toEqual([]);
	expect(filled(twice!)).toBeCloseTo(16, 3);
});

test("a border goes round all that is near, and what is slimmer than it is wide goes away", () => {
	const frame: Drawn = [box(0, 0, 10), box(3, 3, 4)];
	const areas = (by: number, ...of: Drawn[]) =>
		bordered(of, by).map((it) => [it.length, filled(it)]);
	const near = (value: number) => expect.closeTo(value, 2);
	expect(areas(1, frame)).toEqual([[2, near(12 ** 2 - 2 ** 2)]]);
	expect(areas(-1, frame)).toEqual([[2, near(8 ** 2 - 6 ** 2)]]);
	// The hole closes, and what is left of the frame is nothing.
	expect(areas(2.1, frame)).toEqual([[1, near(14.2 ** 2)]]);
	expect(areas(-1.6, frame)).toEqual([]);
	// Two that are near to one another grow into one; one with a slim waist becomes two.
	expect(areas(0.6, [box(0, 0, 4)], [box(5, 0, 4)])).toEqual([
		[1, near(10.2 * 5.2)],
	]);
	const bone = merged([[box(0, 0, 4)], [box(6, 0, 4)], [box(3, 1.5, 4, 1)]]);
	expect(bone).toHaveLength(1);
	expect(areas(-0.6, ...bone)).toEqual([
		[1, near(2.8 ** 2)],
		[1, near(2.8 ** 2)],
	]);
	// A pointed corner is cut off round, in short straight steps, no further out than all else.
	const [[thorn]] = bordered(
		[
			[
				[
					[0, 0],
					[10, 0],
					[0, 0.5],
				],
			],
		],
		0.5,
	) as [[Flat[]]];
	expect(Math.max(...thorn.map(([x]) => x))).toBeWithin(10.47, 10.5001);
});

test("rings that lie in one another are a frame, and what is in it by itself", () => {
	const rings = [box(3, 3, 4), box(0, 0, 10), box(4, 4, 2), box(20, 0, 1)];
	const all = pieced(rings).map((rings) => [rings.length, filled(rings)]);
	expect(all.toSorted(([a], [b]) => a! - b!)).toEqual([
		[1, 4],
		[1, 1],
		[2, 84],
	]);
});

test("a raised drawing has its edges as asked, and its front in a box of its own", () => {
	const plate: Drawn = [box(0, 0, 10), box(3, 3, 4)];
	const shapes = [
		{ bevel: 0 },
		{ bevel: 0.4 },
		{ bevel: 0.4, edges: { steps: 4 } },
		{ bevel: 0.4, edges: { cut: true } },
	].map((how) => {
		const out = solid();
		raised(out, plate, [0, 2], how);
		return meshOf(out);
	});
	for (const shape of shapes) expect(faultsOfShape(shape)).toEqual([]);
	const [sharp, soft, round, cut] = shapes.map(
		({ index }) => index.length / 3,
	) as [number, number, number, number];
	expect([soft, cut]).toEqual([sharp + 32, sharp + 32]);
	expect(round).toBe(sharp + 4 * 32);
	// What is cut off flat looks just between the two sides that it is between.
	const { normal } = shapes[3]!;
	const ups = new Set(
		Array.from(normal)
			.filter((_, i) => i % 3 === 2)
			.map((up) => Math.abs(up).toFixed(3)),
	);
	expect([...ups].toSorted()).toEqual(["0.000", "0.707", "1.000"]);

	const [rest, front] = [solid(), solid()];
	raised(rest, plate, [0, 2], { bevel: 0.4, front });
	const heights = (from: typeof front) =>
		from.position.filter((_, i) => i % 3 === 2);
	expect(Math.min(...heights(front))).toBeCloseTo(1.6, 9);
	expect(Math.max(...heights(rest))).toBeCloseTo(1.6, 9);
	expect(rest.index.length + front.index.length).toBe(shapes[1]!.index.length);
});
