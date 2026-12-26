/** The numbers that floors are made of (src/algorithms/floors): nothing overlaps, nothing is left out, and nothing depends on the order. */
import { describe, expect, test } from "bun:test";
import {
	carpet,
	checks,
	flat,
	folded,
	gridOf,
	groundOf,
	heightIn,
	inFrom,
	kilim,
	type LandName,
	lands,
	layings,
	outlineOf,
	printOf,
	rolled,
	rollOf,
	sheetOf,
	type Soft,
	stripes,
	tableOf,
	trodden,
	upStairs,
	walked,
	waterOn,
	yields,
} from "../src/algorithms/floors";
import { randomOf } from "../src/algorithms/random";
import { faultsOfShape } from "../scripts/models/check";

const extent = (list: Float32Array, k: number) => {
	let [low, high] = [Infinity, -Infinity];
	for (let i = k; i < list.length; i += 3) {
		low = Math.min(low, list[i]!);
		high = Math.max(high, list[i]!);
	}
	return [low, high] as const;
};

describe("how it is laid", () => {
	test("each way leaves no hole and lays nothing twice", () => {
		for (const laying of Object.values(layings)) {
			const table = tableOf(laying);
			// Each piece is there as often as its cells say.
			const areas = laying.rects.reduce((sum, [, , w, h]) => sum + w * h, 0);
			expect(areas).toBe(laying.across * laying.rows);
			for (let i = 0; i < table.length; i += 4) {
				expect(table[i]!).toBeLessThan(table[i + 2]!);
				expect(table[i + 1]!).toBeLessThan(table[i + 3]!);
			}
		}
	});
	test("one with a hole, or with two in one place, is refused", () => {
		const own = { across: 2, rows: 1, shear: 0 };
		expect(() => tableOf({ ...own, rects: [[0, 0, 1, 1]] })).toThrow("hole");
		expect(() =>
			tableOf({ ...own, rects: [[0, 0, 2, 1], [1, 0, 1, 1]] }),
		).toThrow("two pieces");
	});
});

describe("water", () => {
	const chance = randomOf(3);
	const ground = (seed: number, metres = 2.4) =>
		gridOf([metres, metres], 0.03, (x, z) => lands.laid(x * 3, z * 3, seed));
	test("stands level in each hollow, and never higher than it can", () => {
		for (let seed = 0; seed < 12; seed++) {
			const own = ground(seed);
			const much = 0.1 + 0.9 * chance();
			const { over, away, nx, height } = waterOn(own, much);
			const full = waterOn(own, 1).over!;
			let wet = 0;
			for (let k = 0; k < height.length; k++) {
				expect(over![k]!).toBeLessThanOrEqual(full[k]! + 1e-6);
				if (over![k]! <= 0) continue;
				wet++;
				expect(away![k]).toBe(0);
				const next = k + 1;
				if (next % nx && over![next]! > 0)
					expect(
						Math.abs(over![k]! + height[k]! - over![next]! - height[next]!),
					).toBeLessThan(1e-5);
			}
			expect(wet).toBeGreaterThan(0);
		}
	});
	test("there is none where it is dry, or runs off", () => {
		expect(waterOn(ground(1), 0).over!.some((v) => v > 0)).toBeFalse();
		const slope = gridOf([2, 2], 0.05, (x) => x * 0.02);
		expect(waterOn(slope, 1).over!.some((v) => v > 0)).toBeFalse();
	});
});

describe("feet", () => {
	const level = (cell = 0.01) => gridOf([2, 4], cell, () => 0);
	test("press snow together, push sand aside, and mud more yet", () => {
		const left = (Object.keys(yields) as Soft[]).map((soft) => {
			const { height } = printOf(soft, 0.02);
			let [up, down] = [0, 0];
			for (const v of height) v > 0 ? (up += v) : (down -= v);
			return up / down;
		});
		expect(left[0]!).toBeLessThan(0.1);
		// (Some of what sand gives aside slides back in.)
		expect(left[1]!).toBeWithin(0.1, 0.3);
		expect(left[2]!).toBeWithin(0.3, 0.45);
	});
	test("leave the same whatever order they come in", () => {
		const steps = walked([0, -1.8], [0.4, 1.8], randomOf(5));
		const one = trodden(level(), steps, "snow", 0.3);
		const other = trodden(level(), steps.toReversed(), "snow", 0.3);
		expect(one.height).toEqual(other.height);
		expect(Math.min(...one.height)).toBeWithin(-0.2, -0.15);
	});
	test("the big toe is on the side of the other foot", () => {
		// Whoever goes to +z has their left at +x: the ball of the left foot leans out to there.
		const at = (left: boolean) => {
			const { nx, nz, cell, height } = trodden(
				gridOf([0.6, 0.6], 0.005, () => 0),
				[{ x: 0, z: 0, turn: 0, left }],
				"sand",
				0.03,
			);
			let [sum, many] = [0, 0];
			for (let j = 0; j < nz; j++)
				for (let i = 0; i < nx; i++)
					if (height[j * nx + i]! < -0.01) {
						sum += (i + 0.5 - nx / 2) * cell;
						many++;
					}
			return sum / many;
		};
		expect(at(true)).toBeGreaterThan(0.001);
		expect(at(false)).toBeCloseTo(-at(true), 3);
	});
	test("ten steps take less than a tenth of a second", () => {
		const steps = walked([0, -1.8], [0.4, 1.8], randomOf(6)).slice(0, 10);
		expect(steps).toHaveLength(10);
		const own = gridOf([4, 4], 4 / 512, () => 0);
		// (Once before, as for any other: what is measured is the going, not the reading of the code.)
		trodden(own, steps, "snow", 0.21);
		const times = [0.22, 0.24, 0.26].map((deep) => {
			const from = performance.now();
			trodden(own, steps, "snow", deep);
			return performance.now() - from;
		});
		expect(Math.min(...times)).toBeLessThan(100);
	});
});

describe("something flat", () => {
	const strip = (line: ReturnType<typeof flat>, thick = 0.005) =>
		sheetOf({ line, thick, half: () => 0.3 });
	test("goes up stairs, and is as long as what it lies on", () => {
		const line = upStairs({
			many: 3,
			high: 0.15,
			deep: 0.34,
			before: 0.8,
			after: 0.7,
			over: 0.02,
			under: 0.012,
		});
		const end = line.at(line.long);
		expect(end.y).toBeCloseTo(0.45, 3);
		expect(end.turn).toBeCloseTo(0, 3);
		expect(end.z).toBeCloseTo(0.8 + 2 * 0.34 + 0.7, 2);
		expect(faultsOfShape(strip(line))).toEqual([]);
	});
	test("is as thick rolled up as it takes room", () => {
		const [long, thick, core] = [1.83, 0.0056, 0.02];
		const own = strip(rolled(long, 0.2, thick, core));
		const [low, high] = extent(own.position, 1);
		expect(high - low).toBeCloseTo(
			2 * rollOf(long - 0.2, thick, core),
			1.8,
		);
		// (It may be let in where it begins to go round, but not by more than it is thick.)
		expect(low).toBeGreaterThan(-thick);
		expect(faultsOfShape(own)).toEqual([]);
	});
	test("comes down again behind each fold", () => {
		const line = folded(2, [
			{ at: 0.7, wide: 0.24, high: 0.03 },
			{ at: 1.4, wide: 0.18, high: 0.02 },
		]);
		const heights = Array.from({ length: 200 }, (_, i) => line.at(i / 100).y);
		expect(Math.max(...heights)).toBeWithin(0.02, 0.04);
		expect(Math.min(...heights)).toBeGreaterThan(-0.002);
		expect(line.at(2).y).toBeCloseTo(0, 2);
		expect(line.at(2).turn).toBeCloseTo(0, 4);
	});
	test("has the outline that it is cut to", () => {
		for (const oval of [false, true]) {
			const { half, stops } = outlineOf(1.2, 2, 0.1, oval);
			const own = sheetOf({ line: flat(2), half, stops, thick: 0.01, pile: 0.006 });
			expect(faultsOfShape(own)).toEqual([]);
			const { position } = own;
			for (let i = 0; i < position.length; i += 3) {
				const from = inFrom(
					{ size: [1.2, 2], corner: 0.1, ...(oval && { oval: true as const }) },
					position[i]!,
					position[i + 2]!,
				);
				expect(Math.abs(from)).toBeLessThan(0.02);
			}
		}
	});
});

describe("ground", () => {
	test("has no gap between its large faces and its small ones", () => {
		for (const name of Object.keys(lands) as LandName[]) {
			const grid = gridOf([2.4, 1.6], 0.02, (x, z) => lands[name](x, z, 4));
			const { position, index, normal, extra } = groundOf(grid, [2.4, 1.6], {
				off: 0.0015,
				foot: 0.1,
			});
			expect(
				faultsOfShape({ position, index, normal, extra: {}, uv: undefined } as never),
				name,
			).toEqual([]);
			expect(extra.on!.data.length / 4).toBe(position.length / 3);
			// Every edge has a face on both its sides, by where it is.
			const at = new Map<string, number>();
			const place = (i: number) =>
				[0, 1, 2].map((k) => position[3 * i + k]!.toFixed(5)).join();
			for (let t = 0; t < index.length; t += 3)
				for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
					const [p, q] = [place(index[t + a]!), place(index[t + b]!)];
					const [key, by] = p < q ? [`${p} ${q}`, 1] : [`${q} ${p}`, -1];
					at.set(key, (at.get(key) ?? 0) + by);
				}
			// (Its underside is one face: only along its foot there are more corners above than below.)
			const open = [...at].filter(
				([key, sum]) => sum && !key.split(" ").every((it) => +it.split(",")[1]! === 0),
			);
			expect(open.length, name).toBe(0);
		}
	});
	test("reads the same between its cells as at them", () => {
		const grid = gridOf([2, 2], 0.1, (x, z) => x + 2 * z);
		expect(heightIn(grid, 0.13, -0.42)).toBeCloseTo(0.13 - 0.84, 5);
	});
});

describe("plans", () => {
	test("are the same for the same seed, and only of eight colours", () => {
		for (const medallion of [true, false]) {
			const [one, same, other] = [4, 4, 5].map((seed) =>
				carpet(1.4, 2.1, seed, medallion),
			);
			expect(one).toEqual(same!);
			expect(one!.cells).not.toEqual(other!.cells);
			for (const plan of [one!, kilim(1.4, 2.1)]) {
				expect(plan.cells).toHaveLength(plan.nx * plan.nz);
				expect(Math.max(...plan.cells)).toBeLessThan(8);
				expect(plan.nx * plan.cell[0]).toBeCloseTo(0.7, 9);
				expect(plan.nz * plan.cell[1]).toBeCloseTo(1.05, 9);
			}
		}
	});
	test("are no larger for a large carpet", () => {
		const { nx, nz } = carpet(6, 9, 1, true);
		expect(nx * nz).toBeLessThan(115_000);
	});
	test("come out even at the edge", () => {
		expect(stripes(1, 2, 0.06, 2).nx).toBe(8);
		expect(checks(1, 2, 0.12).nz).toBe(8);
	});
});
