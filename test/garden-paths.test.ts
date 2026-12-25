import { expect, test } from "bun:test";
import {
	cane,
	canesOf,
	caneShape,
	KEPT,
	THICK,
} from "../src/parts/garden/bamboo";
import { pathBanks } from "../src/parts/garden/banks";
import { FENCE } from "../src/parts/garden/cedars";
import { corridorPiece, pathPiece } from "../src/parts/garden/furnish";
import {
	bambooPiece,
	cedarsPiece,
	pagodaPiece,
	pondPiece,
} from "../src/parts/garden/furnish-paths";
import {
	bankHigh,
	elderAt,
	halfAt,
	LAND,
	SPACING,
	TERRACE,
	TOWER_FOOT,
	towerAt,
	treeAt,
	woodsOf,
} from "../src/parts/garden/grounds";
import { PAGODA } from "../src/parts/garden/pagoda";
import { CARP, carpOf } from "../src/parts/garden/carp";
import { bridge, islandPine } from "../src/parts/garden/pond";
import {
	shoreline,
	toIsland,
	toShore,
	toWater,
	WATER,
} from "../src/parts/garden/pond-shape";
import { L0, L1, V0, V1 } from "../src/parts/garden/pond-three";
import {
	besideOf,
	PATH,
	type District,
	plan,
	seedOf,
	type Span,
	spansOf,
	TOWER,
} from "../src/parts/garden/tour";
import { atOnce } from "../src/parts/making";
import { cross, length, sub, unit, type V } from "../src/parts/vector";
import type { Works } from "../src/parts/works/shape";
import { createTownStreet } from "../src/places/town/street";
import { flickering, met, reversed } from "./joinery";

const roadOf = (seed: number) => createTownStreet(plan, seed);
/** The first two of a district along a road: they lie either way round. */
const twoOf = (district: District, seed = 3) => {
	const road = roadOf(seed);
	const spans = spansOf(road, 0, 1800)
		.filter((span) => span.district === district)
		.slice(0, 2);
	expect(spans.length).toBe(2);
	return { road, spans, at: besideOf(road) };
};
const pieces = {
	pond: pondPiece,
	pagoda: pagodaPiece,
	bamboo: bambooPiece,
	cedars: cedarsPiece,
} as const;
type Other = keyof typeof pieces;
const every = { ...pieces, gate: pathPiece, corridor: corridorPiece } as const;
type Any = keyof typeof every;
const built = new Map<string, ReturnType<typeof make>>();
function make(district: Any, k: number) {
	const { road, spans } = twoOf(district);
	const span = spans[k]!;
	// (Counted from near by, as it is drawn: a kilometre off, numbers are too coarse for a millimetre.)
	const { x, z } = road.at(span.from);
	const origin = [Math.round(x), Math.round(z)] as const;
	const what = atOnce(every[district](road, span, origin, seedOf(road, span)));
	return { road, span, at: besideOf(road, origin), what };
}
const pieceOf = (district: Any, k = 0) => {
	const key = `${district}${k}`;
	if (!built.has(key)) built.set(key, make(district, k));
	return built.get(key)!;
};

for (const district of Object.keys(every) as Any[])
	for (const k of [0, 1])
		test(`what stands by the path of the ${district} is whole, and not in one's way (${k})`, () => {
			const { span, at, what } = pieceOf(district, k);
			for (const works of what.works) {
				const all = [works.position, works.normal, works.grain, works.look];
				expect(all.every((list) => list.every(Number.isFinite))).toBe(true);
				// (A trunk's roots fold as they go into the ground. The stones that one goes on: garden-tour.test.ts.)
				expect(reversed(works).filter(([, y]) => y > 0.05)).toEqual([]);
				if (works.position.some((y, i) => i % 3 === 1 && y > 0.1))
					expect(
						flickering(works)
							.filter(([, y]) => y > 0)
							.slice(0, 4),
					).toEqual([]);
			}
			// Nothing over the ground from one's ankles to over one's head.
			const inWay: string[] = [];
			const step = 2;
			for (const works of what.works) {
				// (Most of it is nowhere near, or under one's feet.)
				if (!reaches(works, at, span)) continue;
				for (let s = span.from; s < span.to - step; s += step) {
					const [p, q] = [at(s, 0, 0), at(s + step, 0, 0)];
					const near = about(works, [p, q], 1.3);
					if (!near.index.length) continue;
					for (const u of [-0.7, 0, 0.7])
						for (const h of [0.12, 0.9, 1.6, 2.1]) {
							const [a, b] = [at(s, u, h), at(s + step, u, h)];
							const far = length(sub(b, a));
							for (const { far: off } of met(near, a, unit(sub(b, a))))
								if (off < far) inWay.push(`${(s + off).toFixed(1)} ${u} ${h}`);
						}
				}
			}
			expect(inWay).toEqual([]);
			for (const { at: foot, model } of what.things) {
				// (One walks under the lanterns that hang.)
				if (model === "lantern-hanging") {
					expect(foot[1]).toBeGreaterThan(2.15);
					continue;
				}
				const near = nearest(at, span, foot);
				if (near < 1.1 && foot[1] > -0.4) throw new Error(`${model} ${near}`);
			}
			// Shrubs keep off what one goes on, and are not so many that they are seen to cost.
			const shrubs = what.shrubs ?? [];
			expect(shrubs.length).toBeLessThan(420);
			for (const { at: foot, wide, high } of shrubs) {
				expect([...foot, wide, high].every(Number.isFinite)).toBe(true);
				expect(nearest(at, span, foot) - wide / 2).toBeGreaterThan(PATH + 0.1);
			}
			// Nor does what grows low stand where one goes, or up out of a shrub.
			const low = what.low ?? [];
			expect(low.length).toBeLessThan(700);
			for (const { at: foot, size, tall } of low) {
				expect([...foot, size, tall].every(Number.isFinite)).toBe(true);
				expect(nearest(at, span, foot) - 0.4 * size).toBeGreaterThan(PATH);
			}
			// Smoke comes out of what stands there, and not in one's face.
			for (const from of what.smoke ?? []) {
				expect(nearest(at, span, from)).toBeGreaterThan(1.5);
				const rims = what.works.filter(({ position }) =>
					position.some(
						(y, i) =>
							i % 3 === 1 &&
							Math.abs(y - from[1]) < 0.1 &&
							Math.hypot(
								position[i - 1]! - from[0],
								position[i + 1]! - from[2],
							) < 0.5,
					),
				);
				expect(rims.length).toBe(1);
			}
			for (const { face } of what.streams ?? [])
				for (let i = 0; i < face.index.length; i += 3) {
					const [a, b, c] = [0, 1, 2].map(
						(n) => face.places[face.index[i + n]!]!,
					) as [V, V, V];
					expect(cross(sub(b, a), sub(c, a))[1]).toBeGreaterThan(0);
				}
			// Its ground looks up, but for the pond's steep edges no less.
			const { moss, land } = what;
			for (const ground of [moss, land]) {
				if (!ground) continue;
				const { places, index, floors } = ground;
				if (district !== "corridor") expect(floors!.length).toBe(places.length);
				let under = 0;
				for (let i = 0; i < index.length; i += 3) {
					const [a, b, c] = [0, 1, 2].map((n) => places[index[i + n]!]!) as [
						V,
						V,
						V,
					];
					if (cross(sub(b, a), sub(c, a))[1] <= 0) under++;
				}
				expect(under).toBe(0);
			}
		});
/** Whether any of its corners is over the ground and by the way. */
function reaches(
	{ position }: Works,
	at: ReturnType<typeof besideOf>,
	span: Span,
) {
	const way: V[] = [];
	for (let s = span.from; s <= span.to; s += 3) way.push(at(s, 0, 0));
	for (let i = 0; i < position.length; i += 3) {
		if (position[i + 1]! < 0.1) continue;
		const [x, z] = [position[i]!, position[i + 2]!];
		if (way.some((p) => Math.hypot(p[0] - x, p[2] - z) < 4.5)) return true;
	}
	return false;
}
/** What of it comes within `reach` of the places on the ground between two of them. */
function about(all: Works, [a, b]: readonly [V, V], reach: number): Works {
	const index: number[] = [];
	for (let k = 0; k < all.index.length; k += 3) {
		const own = [0, 1, 2].map((n) => all.index[k + n]!);
		const apart = [0, 2].some((i) => {
			const at = own.map((n) => all.position[n * 3 + i]!);
			return (
				Math.max(...at) < Math.min(a[i]!, b[i]!) - reach ||
				Math.min(...at) > Math.max(a[i]!, b[i]!) + reach
			);
		});
		if (!apart) index.push(...own);
	}
	return { ...all, index };
}
/** Metres from a place to the way's middle. */
function nearest(at: ReturnType<typeof besideOf>, span: Span, to: V) {
	let near = Infinity;
	for (let s = span.from - 2; s <= span.to + 2; s += 0.25) {
		const p = at(s, 0, 0);
		near = Math.min(near, Math.hypot(p[0] - to[0], p[2] - to[2]));
	}
	return near;
}

test("the way goes on level from every path into the next: over the bridge, too, no stone has only water under it", () => {
	for (const district of Object.keys(pieces) as Other[]) {
		const { span } = pieceOf(district);
		for (let s = span.from; s <= span.to; s += 0.4) {
			const l = s - span.from;
			const over = l > bridge[0] && l < bridge[1];
			if (district === "pond" && over) continue;
			// (Over the pagoda's terrace there is gravel beside it, and the ground lies under that.)
			if (district === "pagoda" && Math.abs(s - towerAt(span)[0]) < TERRACE + 1)
				continue;
			for (const side of [-1, 1])
				expect(Math.abs(bankHigh(span, s, side * PATH))).toBeLessThan(0.055);
		}
		// At its ends it is as wide as the stones that go on there, and as high as the ground beside those.
		for (const end of [span.from, span.to]) {
			expect(halfAt(span, end)).toBeCloseTo(PATH, 6);
			for (const u of [6, 10])
				expect(Math.abs(bankHigh(span, end, u))).toBeLessThan(
					span.before === "court" || span.after === "court" ? 1.2 : 0.12,
				);
			expect(bankHigh(span, end, 17)).toBeLessThan(LAND);
		}
	}
	// The slabs end on land, and there is a hand's breadth of ground under them at the least.
	for (const l of bridge) expect(toWater(l, 0)).toBeGreaterThan(0.5);
});

test("a pond's bed lies under its water and its banks over it; its fish and its island keep to their places", () => {
	const { span } = pieceOf("pond");
	for (let l = 6; l < 46; l += 0.5)
		for (let v = -20; v <= 27; v += 0.5) {
			const high = bankHigh(span, span.from + l, v * span.open);
			if (toShore(l, v) > 0) expect(high).toBeLessThan(WATER);
			else if (toWater(l, v) > 0.15 && toWater(l, v) < 2)
				expect(high).toBeGreaterThan(WATER);
		}
	expect(toIsland(...islandPine)).toBeLessThan(-0.8);
	// (Once round, and no edge of it where the span's own ground ends.)
	expect(shoreline.length).toBeGreaterThan(250);
	for (const { l, v } of shoreline) {
		expect(l).toBeGreaterThan(5);
		expect(l).toBeLessThan(47);
		expect(Math.abs(v)).toBeLessThan(27);
	}
	let least = 9;
	for (let seed = 0; seed < 60; seed++) {
		const all = carpOf(seed);
		expect(all.length).toBe(CARP);
		// (Some are red and white, and some golden: one tells them from the water.)
		expect(all.filter(({ kind }) => kind < 4).length).toBeGreaterThan(22);
		for (const { at, size, deep } of all) {
			// None has its back out of the water, or its belly on the bed.
			expect(deep - 0.12 * size).toBeGreaterThan(0.02);
			expect(deep).toBeLessThan(0.4);
			for (let clock = seed; clock < 420; clock += 13)
				least = Math.min(least, toShore(...at(clock)));
			// They swim, and do not dart.
			const [a, b] = [at(seed * 9), at(seed * 9 + 1)];
			expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.95);
		}
	}
	expect(least).toBeGreaterThan(0.35);
	// (Its water's face reaches past the edge on every side: ../src/parts/garden/pond-three.ts.)
	for (const { l, v } of shoreline) {
		expect(Math.min(l - L0, L1 - l)).toBeGreaterThan(0.8);
		expect(Math.min(v - V0, V1 - v)).toBeGreaterThan(0.8);
	}
});

test("lilies lie on a pond's water, reeds stand in it, and ferns keep dry", () => {
	for (const k of [0, 1]) {
		const { what } = pieceOf("pond", k);
		const seen = new Map<string, number>();
		for (const { name, at: foot } of what.low!) {
			seen.set(name, (seen.get(name) ?? 0) + 1);
			if (name === "lily") expect(Math.abs(foot[1] - WATER)).toBeLessThan(0.05);
			else if (name === "reed") expect(foot[1]).toBeLessThan(WATER);
			else expect(foot[1]).toBeGreaterThan(WATER - 0.05);
		}
		for (const name of ["lily", "reed", "fern"])
			expect(seen.get(name) ?? 0).toBeGreaterThan(4);
	}
});

test("no tree stands in the water, on the pagoda's foot, in the bamboo or on the oldest cedar's roots", () => {
	for (const seed of [1, 3]) {
		const road = roadOf(seed);
		const at = besideOf(road);
		const all = spansOf(road, 0, 700);
		const woodAt = woodsOf(road, 0, 700);
		const [xs, zs] = [0, 2].map((i) => {
			const list = all.flatMap(({ from, to }) =>
				[from, (from + to) / 2, to].map((s) => at(s, 0, 0)[i]!),
			);
			return [Math.min(...list) - 40, Math.max(...list) + 40] as const;
		}) as [readonly [number, number], readonly [number, number]];
		const trees: { x: number; z: number; tall: number; sort: string }[] = [];
		for (let i = Math.floor(xs[0] / SPACING); i * SPACING < xs[1]; i++)
			for (let j = Math.floor(zs[0] / SPACING); j * SPACING < zs[1]; j++) {
				const tree = treeAt(seed, i, j, woodAt);
				if (tree) trees.push(tree);
			}
		for (const span of all) {
			const own = ([x, , z]: V, off: number) =>
				trees.filter((tree) => Math.hypot(tree.x - x, tree.z - z) < off);
			if (span.district === "pond")
				for (const { l, v } of shoreline)
					expect(own(at(span.from + l, v * span.open, 0), 1.2).length).toBe(0);
			if (span.district === "pagoda") {
				const [s, u] = towerAt(span);
				for (const x of [-1, 0, 1])
					for (const z of [-1, 0, 1])
						expect(own(at(s + x * TERRACE, u + z * TERRACE, 0), 3).length).toBe(
							0,
						);
			}
			if (span.district === "cedars") {
				const elder = elderAt(at, span);
				expect(own(elder, FENCE + 3).length).toBe(0);
				const about_ = own(elder, 30);
				expect(
					about_.filter(({ sort }) => sort === "cedar").length / about_.length,
				).toBeGreaterThan(0.75);
				// One goes past its fence, and near enough to look up at it.
				const near = nearest(at, span, elder);
				expect(near).toBeGreaterThan(
					FENCE + halfAt(span, span.from + 37) + 0.2,
				);
				expect(near).toBeLessThan(FENCE + 4);
			}
			if (span.district === "bamboo")
				for (let s = span.from; s <= span.to; s += 3)
					expect(own(at(s, 0, 0), 14).length).toBe(0);
		}
	}
});

test("from the veranda before it one sees the pagoda over the court's wall, whatever trees stand between", () => {
	for (const seed of [1, 2, 3, 4]) {
		const road = roadOf(seed);
		const at = besideOf(road);
		const all = spansOf(road, 0, 900);
		const woodAt = woodsOf(road, 0, 900);
		for (const [k, span] of all.entries()) {
			const before = all[k - 1];
			if (span.district !== "pagoda" || !before) continue;
			const eye = at(before.to - 9, 0, 1.6);
			const [s, u] = towerAt(span);
			const foot = at(s, u, 0);
			const [dx, dz] = [foot[0] - eye[0], foot[2] - eye[2]];
			const far = Math.hypot(dx, dz);
			// To the side that the court lies open to, and not so far round that a wall of the hall hides it.
			const { heading } = road.at(before.to - 9);
			const aside =
				(Math.sin(Math.atan2(dz, dx) - heading) * before.open * 180) / Math.PI;
			expect(aside).toBeGreaterThan(4);
			for (let i = -30; i <= 30; i++)
				for (let j = -30; j <= 30; j++) {
					const tree = treeAt(
						seed,
						Math.round((eye[0] + dx / 2) / SPACING) + i,
						Math.round((eye[2] + dz / 2) / SPACING) + j,
						woodAt,
					);
					if (!tree) continue;
					const [x, z] = [tree.x - eye[0], tree.z - eye[2]];
					const on = (x * dx + z * dz) / far;
					const off = Math.abs(z * dx - x * dz) / far;
					if (on < 1 || on > far || off > (2 * on) / far) continue;
					// (Its third roof and all over it.)
					const sight = eye[1] + ((PAGODA.floors[2]! - eye[1]) * on) / far;
					expect(tree.tall + LAND).toBeLessThan(sight + 0.01);
				}
		}
	}
	// As high as the highest that stand; one goes over its terrace, and not up its steps.
	expect(PAGODA.high).toBeGreaterThan(48);
	expect(PAGODA.high).toBeLessThan(56);
	expect(TOWER.at + TERRACE).toBeLessThan(TOWER.long - 6);
	expect(TOWER.aside).toBeLessThan(TERRACE - 4);
	expect(TOWER.aside).toBeGreaterThan(TOWER_FOOT + 8);
});

test("no cane grows through a lantern or a stone that stands in the grove", () => {
	for (let seed = 1; seed <= 12; seed++) {
		const road = roadOf(seed);
		const span = spansOf(road, 0, 1200).find(
			(one) => one.district === "bamboo",
		)!;
		const { canes, things } = atOnce(
			bambooPiece(road, span, [0, 0], seedOf(road, span)),
		);
		for (const { at } of things)
			for (const { at: foot } of canes!)
				expect(Math.hypot(foot[0] - at[0], foot[2] - at[2])).toBeGreaterThan(
					0.45,
				);
	}
});

test("bamboo leaves the way free up to over one's head, and closes over it", () => {
	const { road, spans, at } = twoOf("bamboo");
	for (const span of spans) {
		const canes = canesOf(span, at, seedOf(road, span));
		expect(canes.length).toBeGreaterThan(450);
		expect(canes.length).toBeLessThan(1000);
		let over = 0;
		// Through the foot they measure as a kept grove's do: 14 cm or so, none of them a reed.
		const thick = canes.map(({ size }) => 2 * cane.radius * size);
		const mean = thick.reduce((sum, one) => sum + one, 0) / thick.length;
		expect(Math.abs(mean - 0.143)).toBeLessThan(0.01);
		expect(Math.min(...thick) * THICK[0]).toBeGreaterThan(0.09);
		expect(Math.max(...thick) * THICK[1]).toBeLessThan(0.205);
		for (const { at: foot, lean, size } of canes) {
			const off = nearest(at, span, foot);
			expect(off).toBeGreaterThan(PATH + 1.1);
			// (It bows by a power of how high it is: at 2.5 m by next to nothing.)
			expect(Math.hypot(...lean) * (2.5 / (12.5 * size)) ** 2.3).toBeLessThan(
				0.17,
			);
			const top: V = [foot[0] + lean[0], 0, foot[2] + lean[1]];
			if (nearest(at, span, top) < 1.6) over++;
		}
		expect(over).toBeGreaterThan(20);
	}
	const [near, far] = [caneShape(5, true), caneShape(5, false)];
	const share = far.leaves.index.length / near.leaves.index.length;
	expect(Math.abs(share - KEPT)).toBeLessThan(0.08);
	for (const { stem, leaves } of [near, far]) {
		expect(Math.max(...stem.index)).toBeLessThan(stem.position.length / 3);
		expect(Math.max(...leaves.index)).toBeLessThan(leaves.position.length / 3);
		expect([...stem.position, ...leaves.side].every(Number.isFinite)).toBe(
			true,
		);
	}
});

test("the ground beside a path has something strewn on it only where that belongs", () => {
	const share = (district: Other, k: number) => {
		const { span, at } = pieceOf(district);
		const { floors } = atOnce(pathBanks(span, at)).land;
		return floors!.filter((floor) => floor[k]! > 0.5).length / floors!.length;
	};
	expect(share("bamboo", 0)).toBeGreaterThan(0.4);
	expect(share("bamboo", 2)).toBeGreaterThan(0.02);
	expect(share("pond", 1)).toBeGreaterThan(0.03);
	expect(share("cedars", 1)).toBeGreaterThan(0.08);
	expect(share("pagoda", 0) + share("pagoda", 2)).toBe(0);
	// (That on its terrace: four corners.)
	expect(share("pagoda", 1)).toBeLessThan(0.002);
});
