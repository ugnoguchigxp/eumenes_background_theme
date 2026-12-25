import { expect, test } from "bun:test";
import { corridorOf } from "../src/parts/garden/corridor";
import { POOL, sideHigh } from "../src/parts/garden/corridor-side";
import { corridorPiece } from "../src/parts/garden/furnish";
import { cedarsPiece } from "../src/parts/garden/furnish-paths";
import {
	bankHigh,
	LAND,
	SPACING,
	treeAt,
	woodsOf,
} from "../src/parts/garden/grounds";
import { toPool } from "../src/parts/garden/pond-shape";
import { sceneryOf } from "../src/parts/garden/scenery";
import {
	inScene,
	scenesOf,
	STREAM,
	streamAt,
	toStream,
} from "../src/parts/garden/scenes";
import {
	besideOf,
	corridorLine,
	GATE,
	isPath,
	plan,
	seedOf,
	spansOf,
} from "../src/parts/garden/tour";
import { atOnce } from "../src/parts/making";
import { underAt } from "../src/parts/garden/undergrowth";
import { createTownStreet } from "../src/places/town/street";
import { flickering, reversed } from "./joinery";

const roadOf = (seed: number) => createTownStreet(plan, seed);

test("by a path no scene lies next to its like or across from it, and behind each gate there is water and a roof to sit under", () => {
	for (const seed of [1, 2, 3, 4, 5, 6])
		for (const span of spansOf(roadOf(seed), 0, 1300)) {
			const all = scenesOf(span);
			if (span.district !== "gate" && span.district !== "cedars") {
				expect(all).toEqual([]);
				continue;
			}
			for (const [k, one] of all.entries())
				for (const other of all.slice(k + 1)) {
					const next =
						one.side === other.side
							? Math.min(
									Math.abs(one.to - other.from),
									Math.abs(other.to - one.from),
								) < 8
							: one.from < other.to && other.from < one.to;
					if (next) expect(one.kind).not.toBe(other.kind);
				}
			const kinds = all.map(({ kind }) => kind);
			expect(kinds).toContain("brook");
			if (span.district === "gate")
				expect(kinds).toContain(span.set ? "teahouse" : "arbour");
			// (The gate's own wall stands between two of them.)
			for (const { from, to } of all)
				if (span.district === "gate")
					expect(from > GATE + 2 || to < GATE - 2).toBe(true);
		}
});

test("a stream runs between its banks, and comes out from under shrubs and goes in under them", () => {
	for (const seed of [1, 3, 5]) {
		const road = roadOf(seed);
		for (const span of spansOf(road, 0, 1300)) {
			const brooks = scenesOf(span).filter(({ stream }) => stream);
			if (!brooks.length) continue;
			const { shrubs } = atOnce(sceneryOf(road, span, [0, 0]));
			const at = besideOf(road);
			for (const { side, stream } of brooks) {
				const { from, to } = stream!;
				for (let l = from + 0.7; l < to - 0.7; l += 0.3) {
					const v = streamAt(stream!, l);
					const high = (off: number) =>
						bankHigh(span, span.from + l, (v + off) * side);
					expect(high(0)).toBeLessThan(STREAM - 0.05);
					for (const off of [-2.4, 2.4])
						if (toStream(stream!, l, v + off) > 0.5)
							expect(high(off)).toBeGreaterThan(STREAM - 0.03);
				}
				for (const end of [from, to]) {
					const foot = at(span.from + end, streamAt(stream!, end) * side, 0);
					const over = shrubs.filter(
						({ at: [x, , z] }) => Math.hypot(x - foot[0], z - foot[2]) < 2.4,
					);
					expect(over.length).toBeGreaterThan(1);
				}
			}
		}
	}
});

test("from one path into the next the ground goes on without a step", () => {
	for (const seed of [1, 3]) {
		const all = spansOf(roadOf(seed), 0, 1300);
		for (const [k, span] of all.slice(1).entries()) {
			const last = all[k]!;
			if (!isPath(span.district) || !isPath(last.district)) continue;
			for (let u = -14; u <= 14; u += 0.5)
				expect(
					Math.abs(bankHigh(last, last.to, u) - bankHigh(span, span.from, u)),
				).toBeLessThan(0.03);
		}
	}
});

test("the wood's own trees keep out of the scenes", () => {
	const span = spansOf(roadOf(3), 0, 100).find(
		({ district }) => district === "gate",
	)!;
	for (const { from, to, side } of scenesOf(span)) {
		const l = (from + to) / 2;
		expect(inScene(span, l, side * 6)).toBe(true);
		expect(inScene(span, l, side * 20)).toBe(false);
	}
});

test("what grows in the wood stands on its ground, and out of the pond that a corridor goes over", () => {
	for (const seed of [1, 2]) {
		const road = roadOf(seed);
		const at = besideOf(road);
		const woodAt = woodsOf(road, 0, 700);
		let [banked, by] = [0, 0];
		for (const span of spansOf(road, 0, 640)) {
			if (span.district === "court") continue;
			const wide = span.wet ? 11 : 26;
			const long = span.to - span.from;
			/** Its places, about a metre from one to the next, with the ground's height at each. */
			const places: { x: number; z: number; l: number; u: number }[] = [];
			for (let l = 1; l < long; l++)
				for (let u = -wide; u <= wide; u++) {
					const [x, , z] = at(span.from + l, u, 0);
					places.push({ x, z, l, u });
				}
			const squares = new Set(
				places.map(
					({ x, z }) => `${Math.floor(x / SPACING)},${Math.floor(z / SPACING)}`,
				),
			);
			for (const key of squares) {
				const [i, j] = key.split(",").map(Number) as [number, number];
				const tree = treeAt(seed, i, j, woodAt);
				const all = underAt(seed, i, j, woodAt).map(
					({ at: [x, y, z], high }) => ({ x, z, foot: y, top: y + high }),
				);
				if (tree)
					all.push({
						x: tree.x,
						z: tree.z,
						foot: tree.high,
						top: tree.high + tree.tall,
					});
				for (const { x, z, foot, top } of all) {
					const on = places.find(
						(one) => Math.hypot(one.x - x, one.z - z) < 0.72,
					);
					if (!on) continue;
					by++;
					if (span.wet) expect(toPool(on.l, on.u)).toBeGreaterThan(0);
					if (!isPath(span.district)) continue;
					// (On a slope it is between the lowest and the highest near by.)
					const about = [-1, 0, 1].flatMap((l) =>
						[-1, 0, 1].map((u) =>
							Math.max(LAND, bankHigh(span, span.from + on.l + l, on.u + u)),
						),
					);
					const [low, high] = [Math.min(...about), Math.max(...about)];
					if (low > LAND + 0.4) banked++;
					expect(foot).toBeLessThan(high + 0.05);
					expect(foot).toBeGreaterThan(low - 0.8);
					expect(top).toBeGreaterThan((low + high) / 2 + 0.25);
				}
			}
		}
		expect(by).toBeGreaterThan(300);
		expect(banked).toBeGreaterThan(100);
	}
});

test("every other corridor goes over a pond: its posts stand in the water, and that lies between its banks", () => {
	for (const seed of [1, 3, 7]) {
		const road = roadOf(seed);
		const all = spansOf(road, 0, 1300).filter(
			({ district }) => district === "corridor",
		);
		expect(all.length).toBeGreaterThan(3);
		all.slice(1).forEach(({ wet }, k) => expect(wet).toBe(!all[k]!.wet));
		// (It is the same from wherever one looks at it.)
		for (const one of all)
			expect(
				spansOf(road, one.from + 1, one.from + 2).find(
					({ from }) => from === one.from,
				)!.wet,
			).toBe(one.wet);
	}
	const span = spansOf(roadOf(3), 0, 1300).find(({ wet }) => wet)!;
	expect(toPool(15, 0)).toBeLessThan(-3);
	for (let l = 1; l < 29; l += 0.5)
		for (let u = -11; u <= 11; u += 0.5) {
			const high = sideHigh(span, span.from + l, u);
			const off = toPool(l, u);
			if (off < 0) expect(high).toBeLessThan(POOL - 0.05);
			if (off > 1.2 && off < 2.4 && Math.abs(u) < 8)
				expect(high).toBeGreaterThan(POOL);
			expect(high).toBeLessThan(LAND + 0.45);
			// Halls stand on dry land.
			if (l < 3.5 || l > 26.5) expect(off).toBeGreaterThan(0.5);
		}
});

test("a corridor over a pond is whole, with its lattice, its paper and its lanterns", () => {
	const road = roadOf(3);
	for (const span of spansOf(road, 0, 1300).filter(({ wet }) => wet)) {
		const works = corridorOf(corridorLine(road, span), -LAND, 3, true);
		expect(works.position.every(Number.isFinite)).toBe(true);
		expect(works.index.length / 3).toBeLessThan(60_000);
		expect(reversed(works)).toEqual([]);
		expect(flickering(works).slice(0, 6)).toEqual([]);
	}
});

test("what stands in the scenes is the same each time it is built", () => {
	const road = roadOf(5);
	for (const [district, piece] of [
		["cedars", cedarsPiece],
		["corridor", corridorPiece],
	] as const) {
		const span = spansOf(road, 0, 1300).find(
			(one) => one.district === district,
		)!;
		const [a, b] = [0, 1].map(() =>
			atOnce(piece(road, span, [0, 0], seedOf(road, span))),
		);
		expect(a!.shrubs).toEqual(b!.shrubs);
		expect(a!.things).toEqual(b!.things);
	}
});
