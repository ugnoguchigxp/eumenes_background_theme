import { expect, test } from "bun:test";
import {
	composed,
	farOf,
	type Garden,
	looks,
	looksAfter,
} from "../src/parts/garden/compose";
import { FENCE, fenceLines, fenceOf, walled } from "../src/parts/garden/fences";
import { heapOf } from "../src/parts/garden/heap";
import { hedge, nothing, rounded } from "../src/parts/garden/hedges";
import { groundUnder, mound } from "../src/parts/garden/islands";
import { court, placeAt, rake } from "../src/parts/garden/kinds";
import { SUNK } from "../src/parts/garden/models";
import { rakingOf } from "../src/parts/garden/raking";
import { rimOf, waterFace } from "../src/parts/garden/rim";
import { offShore, type Shore } from "../src/parts/garden/shore";
import { laidAt, squareMoss, squareStones } from "../src/parts/garden/squares";
import { faultsOf, stonesOf } from "../src/parts/garden/stones";
import { atOnce } from "../src/parts/making";
import { cross, sub, type V } from "../src/parts/vector";
import { flickering, reversed } from "./joinery";

const straight = placeAt([0, 0, 0], -Math.PI / 2);
const { side, sand, kerb } = court;
const [near, far] = sand;
/** Every garden there is, each with a few numbers. */
const gardens = looks.flatMap((_, set) =>
	[5, 212, 9041].map((seed) => ({ set, garden: composed(set, seed + set) })),
);
const landOf = ({ groups }: Garden) => groups.find(({ shore }) => shore);
const withShore = gardens.flatMap(({ set, garden }) => {
	const land = landOf(garden);
	return land ? [{ set, garden, land, shore: land.shore! as Shore }] : [];
});

test("two gardens by one corridor have nothing in common, and one of them at the most has a wall one does not see over", () => {
	const themes = new Set(looks.map(({ theme }) => theme));
	expect(themes.size).toBe(11);
	expect(looksAfter()).toEqual(looks.map((_, set) => set));
	for (const [set, first] of looks.entries()) {
		const after = looksAfter(set).map((next) => looks[next]!);
		// Whichever comes first, there is much to choose from.
		expect(after.length).toBeGreaterThan(8);
		expect(new Set(after.map(({ theme }) => theme)).size).toBeGreaterThan(4);
		for (const next of after) {
			expect(next.theme).not.toBe(first.theme);
			expect(next.fence).not.toBe(first.fence);
			expect(next.bed).not.toBe(first.bed);
			expect(walled(first.fence) && walled(next.fence)).toBe(false);
		}
	}
	// Most of them have no wall.
	const open = looks.filter(({ fence }) => !walled(fence)).length;
	expect(open / looks.length).toBeGreaterThan(0.6);
});

test("a garden is the same each time it is made, and another with each number", () => {
	for (const set of looks.keys()) {
		// (Functions are no two the same; what they give is looked at below.)
		const told = (seed: number) => JSON.stringify(composed(set, seed));
		expect(told(31)).toBe(told(31));
		expect(new Set([31, 32, 33, 34].map(told)).size).toBe(4);
	}
});

test("sand is raked with lines that a rake draws, and no two courts' quite alike", () => {
	for (const bed of new Set(looks.map((look) => look.bed))) {
		const all = Array.from({ length: 40 }, (_, seed) => rakingOf(bed, seed));
		expect(new Set(all.map(({ apart }) => apart)).size).toBe(40);
		for (const { apart, rings, swell, band, size } of all) {
			expect(apart).toBeGreaterThanOrEqual(rake.apart);
			expect(apart).toBeLessThan(0.26);
			// Whole rings, and the stones' own room for them.
			expect(rings / apart).toBeGreaterThan(2);
			expect(rings).toBeLessThan(0.6);
			// (No wave is so steep that a rake could not go round it.)
			expect(swell[0] * swell[1] + swell[2] * swell[3]).toBeLessThan(1.35);
			expect(band[1]).toBeLessThan(0.6);
			if (bed === "scales" || bed === "checks")
				expect(size / apart).toBeGreaterThan(7);
		}
	}
});

test("a shore goes across its court behind the sand, its stones stand on it or at its edge, and what lies off it keeps clear", () => {
	const strays: string[] = [];
	for (const { garden, land, shore } of withShore) {
		for (let x = -side; x <= side; x += 0.5) {
			// (Where moss is all there is, it begins at the kerb.)
			const sandy = offShore(shore, x, near + 1.6) > 0;
			expect(sandy).toBe(garden.theme !== "moss");
			expect(offShore(shore, x, far - 0.8)).toBeLessThan(0);
		}
		for (const { right, away, wide, thick, turn } of land.stones) {
			const [c, s] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
			const deep = (s * wide + c * thick) / 2;
			expect(away + deep).toBeLessThan(far);
			expect(away - deep).toBeGreaterThan(near);
			expect(Math.abs(right) + (c * wide + s * thick) / 2).toBeLessThan(side);
		}
		const isles = garden.groups.filter((group) => group !== land);
		for (const { stones } of isles)
			for (const { right, away, wide } of stones)
				if (offShore(shore, right, away) - wide / 2 < garden.raking.rings)
					strays.push(`${garden.theme} ${garden.seed}`);
		if (faultsOf(isles) > 0.5) strays.push(`${garden.theme} ${garden.seed}`);
	}
	expect(strays.length).toBeLessThan(withShore.length / 20);
});

test("how far a shore's edge is, is the least way to it", () => {
	const { shore } = withShore[0]!;
	const edge: [number, number][] = [];
	for (let x = -side - 2; x <= side + 2; x += 0.02) {
		let [low, high]: [number, number] = [0, court.deep];
		while (high - low > 1e-4) {
			const middle = (low + high) / 2;
			if (offShore(shore, x, middle) > 0) low = middle;
			else high = middle;
		}
		edge.push([x, low]);
	}
	for (let x = -21; x <= 21; x += 3.1)
		for (let y = 1.5; y < 9.5; y += 0.7) {
			const least = Math.min(
				...edge.map(([ex, ey]) => Math.hypot(ex - x, ey - y)),
			);
			const off = offShore(shore, x, y);
			if (off > 0 || least < 2.5) expect(Math.abs(off)).toBeCloseTo(least, 1);
			else expect(off).toBeLessThan(-2.4);
		}
});

test("a shore's moss rises in hills behind its edge, ends level at a kerb or goes on, and bears its stones", () => {
	// (One of each sort.)
	const seen = new Set<string>();
	for (const { garden, land, shore } of withShore) {
		const sort = `${garden.theme} ${shore.closed}`;
		if (seen.has(sort)) continue;
		seen.add(sort);
		expect(shore.closed).toBe(garden.fence !== "open");
		const { places, index } = mound(land);
		expect(index.length / 3).toBeLessThan(
			garden.theme === "moss" ? 48_000 : 30_000,
		);
		const highest = Math.max(...places.map(([, up]) => up));
		expect(highest).toBeGreaterThan(0.1);
		expect(highest).toBeLessThan(1.4);
		for (const [x, up, y] of places) {
			const kerb = Math.min(far - y, side - Math.abs(x));
			// (A kerb's top is 4 cm over the sand.)
			if (shore.closed) {
				expect(kerb).toBeGreaterThan(-1e-9);
				if (kerb < 0.01) expect(up).toBeLessThan(0.06);
			}
		}
		const things = stonesOf([land], straight, groundUnder);
		land.stones.forEach(({ right, away, high, thick }, k) => {
			const foot = things[k]!.at[1] + SUNK;
			expect(foot).toBeGreaterThanOrEqual(0);
			for (const [x, up, y] of places) {
				if (Math.hypot(x - right, y - away) > thick / 2) continue;
				// It neither drowns there nor stands in the air.
				expect(up).toBeLessThan(foot + high * 0.85);
				expect(up).toBeGreaterThan(foot - SUNK);
			}
		});
	}
	expect(seen.size).toBe(10);
});

test("trees, lanterns and shrubs stand on the ground, off the sand and the water, and none in another", () => {
	for (const { set, garden } of gardens) {
		const { trees, lanterns, bushes, water, rim, groups, fence } = garden;
		/** From where to where whatever goes round it stands: a wall, a hedge or canes. */
		const [front, back] = walled(fence)
			? [far + 0.4, Number.POSITIVE_INFINITY]
			: [far + FENCE.off - 0.4, far + FENCE.off + 0.4];

		const land = landOf(garden);
		const stood = [
			...trees.map((one) => ({ ...one, half: 0.25 })),
			...lanterns.map((one) => ({ ...one, half: 0.3 })),
			...bushes.map((one) => ({ ...one, half: one.wide * 0.42 })),
		];
		for (const [k, one] of stood.entries()) {
			const { right, away, half, ground } = one;
			expect(away).toBeLessThan(farOf(set));
			expect(Math.abs(right)).toBeLessThan(side + 2);
			if (fence !== "open")
				expect(away + half < front || away - half > back).toBe(true);
			expect(ground).toBeGreaterThan(-0.12);
			expect(ground).toBeLessThan(1.4);
			// (A trained tree on an island, and shrubs among the squares, stand in the court itself.)
			if (land && away < far)
				expect(-offShore(land.shore!, right, away)).toBeGreaterThan(half);
			const mouth = water?.mouths.some(
				([x, y]) => Math.hypot(x - right, y - away) < 3,
			);
			if (water && !mouth)
				expect(water.off(right, away)).toBeGreaterThan(half * 0.5);
			for (const stone of land?.stones ?? [])
				expect(
					Math.hypot(stone.right - right, stone.away - away),
				).toBeGreaterThan(half + 0.1);
			if (!mouth)
				for (const other of stood.slice(k + 1))
					if (
						!water?.mouths.some(
							([x, y]) => Math.hypot(x - other.right, y - other.away) < 3,
						)
					)
						expect(
							Math.hypot(other.right - right, other.away - away),
						).toBeGreaterThan(half + other.half);
			if (rim && away > far) expect(ground).toBeCloseTo(rim(right, away), 0);
		}
		if (walled(fence)) expect(rim).toBeUndefined();
		if (water) {
			const outside = garden.outside.flatMap(({ stones }) => stones);
			expect(outside.length).toBeGreaterThan(8);
			for (const { right, away } of outside)
				expect(Math.abs(water.off(right, away))).toBeLessThan(0.4);
		}
		for (const { heap, right, away } of groups)
			if (heap) {
				expect(away - heap.foot).toBeGreaterThan(near + 0.4);
				expect(away + heap.foot).toBeLessThan(far - 0.4);
				expect(Math.abs(right) + heap.foot).toBeLessThan(side - 0.5);
			}
	}
});

/** How many of its triangles one sees from above, of all. */
const upwards = (places: readonly V[], index: readonly number[]) => {
	let ups = 0;
	for (let k = 0; k < index.length; k += 3) {
		const [a, b, c] = index
			.slice(k, k + 3)
			.map((n) => straight(...places[n]!)) as [V, V, V];
		if (cross(sub(b, a), sub(c, a))[1] > 0) ups++;
	}
	return (ups * 3) / index.length;
};
test("the ground outside goes on from the sand's edge without a step, sinks under the land at last, and holds its water", () => {
	const seen = new Set<string>();
	for (const { garden } of gardens) {
		const { rim, water, theme, fence } = garden;
		if (!rim || seen.has(`${theme} ${fence}`)) continue;
		seen.add(`${theme} ${fence}`);
		const { places, index } = atOnce(rimOf(rim, water));
		expect(index.length / 3).toBeLessThan(12_000);
		expect(upwards(places, index)).toBe(1);
		const last = Math.max(...places.map(([, , y]) => y));
		const wide = Math.max(...places.map(([x]) => x));
		for (const [x, up, y] of places) {
			expect(up).toBeLessThan(1.4);
			// (The land round the halls lies 6 cm lower than the sand.)
			if (y === last || Math.abs(x) === wide) expect(up).toBeLessThan(-0.06);
			// (What is under the water, is.)
			if (water && water.off(x, y) < 0) expect(up).toBeLessThan(water.up);
		}
		// Behind kerbs it begins as high as they are: one does not see under it.
		if (fence !== "open")
			for (const [x, up, y] of places) {
				const by = Math.max(Math.abs(x) - side, y - far) - kerb;
				if (y > 1.7 && by < 1e-6)
					expect(Math.abs(up - 0.02)).toBeLessThan(0.04);
			}
		// One could walk on it: nowhere is it steeper than a stair.
		for (let x = -side; x < side; x += 0.9)
			for (let y = far + 0.2; y < far + 3; y += 0.3)
				expect(Math.abs(rim(x, y + 0.1) - rim(x, y))).toBeLessThan(0.09);
		if (!water) continue;
		const face = waterFace(water);
		expect(upwards(face.places, face.index)).toBe(1);
		expect(face.deep.length).toBe(face.places.length);
		expect(Math.max(...face.deep)).toBeGreaterThan(0.6);
		// Of what one sees of a garden with water, much is that.
		const wet = face.deep.filter((deep) => deep > 0).length * 0.42 ** 2;
		expect(wet).toBeGreaterThan(45);
	}
	expect(seen.size).toBeGreaterThan(10);
});

test("a brook runs from shrubs to shrubs, and a pond has its island", () => {
	for (const { garden } of gardens) {
		const { water, theme, bushes } = garden;
		expect(!!water).toBe(theme === "brook" || theme === "pool");
		if (!water) continue;
		expect(water.runs !== 0).toBe(theme === "brook");
		for (const [x, y] of water.mouths) {
			expect(water.off(x, y)).toBeLessThan(0);
			expect(
				bushes.some(({ right, away }) => Math.hypot(right - x, away - y) < 2.5),
			).toBe(true);
		}
		if (!water.island) continue;
		const [x, y] = water.island;
		expect(water.off(x, y)).toBeGreaterThan(0.8);
		for (let k = 0; k < 6; k++) {
			const turn = (k * Math.PI) / 3;
			const off = [Math.cos(turn) * 3.4, Math.sin(turn) * 2.4] as const;
			if (k % 3) expect(water.off(x + off[0], y + off[1])).toBeLessThan(0.7);
		}
	}
});

test("a cone of sand stands as sand can, closed all round; clipped shrubs too are closed, and as high as they are to be", () => {
	for (const { garden } of gardens)
		for (const { heap, right, away } of garden.groups) {
			if (!heap) continue;
			// (Wet and patted down it holds at so much.)
			expect(heap.high / (heap.foot - heap.top)).toBeLessThan(
				Math.tan((57 * Math.PI) / 180),
			);
			const { places, index } = heapOf(heap, right, away);
			expect(upwards(places, index)).toBeGreaterThan(0.99);
			expect(Math.max(...places.map(([, up]) => up))).toBeCloseTo(heap.high, 1);
		}
	const shrub = nothing();
	const bush = { right: 2, away: 4, wide: 1.6, deep: 1.4, high: 0.9 };
	rounded(shrub, { ...bush, ground: 0.3 }, 7);
	const ups = shrub.places.map(([, up]) => up);
	expect(Math.max(...ups)).toBeCloseTo(1.2, 1);
	expect(Math.min(...ups)).toBeLessThan(0.3);
	expect(upwards(shrub.places, shrub.index)).toBeGreaterThan(0.9);
	const row = nothing();
	for (const [a, b] of fenceLines())
		hedge(row, a, b, { high: 1.2, thick: 0.8 }, 3);
	const top = Math.max(...row.places.map(([, up]) => up));
	expect(Math.abs(top - 1.2)).toBeLessThan(0.1);
	// (Its sides are upright: none of it looks down.)
	expect(upwards(row.places, row.index)).toBeGreaterThan(0.4);
	expect(row.places.flat().every(Number.isFinite)).toBe(true);
});

test("a fence of bamboo and the kerbs have no face the wrong way round, nor two in one plane", () => {
	for (const seed of [2, 3]) {
		const fence = fenceOf(straight, "bamboo", seed);
		expect(reversed(fence)).toEqual([]);
		expect(flickering(fence)).toEqual([]);
	}
	expect(reversed(fenceOf(straight, "open", 1, [6, 7]))).toEqual([]);
});

test("on the board every other square is moss, and the stones grow fewer towards one end and away", () => {
	const wide = 2 * Math.round(side / ((far - near) / 18));
	for (const seed of [3, 4]) {
		const laid = (from: number, to: number) => {
			let many = 0;
			for (let i = from; i < to; i++)
				for (let j = 0; j < 18; j++) {
					if (!laidAt(i, j, seed)) continue;
					many++;
					expect((i + j) % 2).toBe(0);
				}
			return many / ((to - from) * 9);
		};
		const ends = [laid(0, 12), laid(wide - 12, wide)];
		if (seed % 2) ends.reverse();
		expect(ends[0]).toBeGreaterThan(0.95);
		expect(ends[1]).toBeLessThan(0.3);
	}
	expect(reversed(squareStones(straight, 3))).toEqual([]);
	const { places, index } = squareMoss(3);
	expect(upwards(places, index)).toBe(1);
	expect(index.length / 3).toBeLessThan(45_000);
});
