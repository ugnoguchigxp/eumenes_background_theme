import { readdirSync } from "node:fs";
import { expect, test } from "bun:test";
import manifest from "../package.json";
import {
	MASSIF,
	heightAt,
	mountain,
	mountainKinds,
	type Field,
	type Mountain,
	type MountainName,
} from "../src/algorithms/mountain";
import { randomOf } from "../src/algorithms/random";
import { rock, rockForms, type Mesh, type Rock } from "../src/algorithms/rock";
import * as made from "../src/algorithms/works";
import { aloneOf, folder } from "./alone";

const top = ({ height }: Field) => height.reduce((a, b) => Math.max(a, b), 0);

test("each algorithm has an entry of its own", () => {
	const entries = readdirSync(folder, { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map(({ name }) => name)
		.toSorted()
		.map((name) => [
			`./algorithms/${name}`,
			`./src/algorithms/${name}/index.ts`,
		]);
	expect(
		Object.entries(manifest.exports).filter(([name]) =>
			name.startsWith("./algorithms/"),
		),
	).toEqual(entries as [string, string][]);
});

test("a mountain is made alone, where there is nothing but the language", async () => {
	const alone = await aloneOf<{
		mountain: typeof mountain;
		mountainKinds: object;
	}>("mountain");
	const kind = { ...mountainKinds.breached, cells: 128 } as const;
	expect(Array.from(alone.mountain(kind, 7).height)).toEqual(
		Array.from(mountain(kind, 7).height),
	);
	expect(Object.keys(alone.mountainKinds)).toEqual(Object.keys(mountainKinds));
});

/** What the heights of seed 7 come to, 256 cells a side, as when they were still the themes' own. */
const asTheyWere: Record<MountainName, string> = {
	range: "fc24675a9fdb3e00",
	wall: "94d76abd3817cd83",
	horn: "c7d04677e6c8cb31",
	arete: "5e2ce28e8b05bbdf",
	old: "50b7a0068936fe68",
	volcano: "5049bb6610f8dde1",
	gullied: "57c9479c58f00161",
	breached: "eed75d2c64593b1e",
	caldera: "2bcbfbf234bdf285",
	neck: "7c262ad5e62af329",
	table: "ab20f4f717210ae3",
};
// (To the last bit only on the same engine: another machine's sines may differ in it. A new Bun may ask for new ones.)
test.if(process.platform === "darwin")(
	"every kind is to the last bit the mountain it was",
	() => {
		const found = Object.entries(mountainKinds).map(([name, kind]) => {
			const { height } = mountain(kind, 7);
			return [name, Bun.hash(new Uint8Array(height.buffer)).toString(16)];
		});
		expect(Object.fromEntries(found)).toEqual(asTheyWere);
	},
);

test("a mountain is as large as is asked, and the same mountain", () => {
	const hill: Mountain = {
		...mountainKinds.old,
		peak: 9,
		bed: 1,
		metres: 60,
		cells: 128,
	};
	expect(mountain({ ...mountainKinds.neck, cells: 128 }, 5).metres).toBe(
		MASSIF,
	);
	const small = mountain(hill, 5);
	expect(small).toMatchObject({ cells: 128, metres: 60 });
	expect(top(small)).toBeCloseTo(9, 3);
	const large = mountain({ ...hill, peak: 900, bed: 100, metres: 6000 }, 5);
	expect(top(large)).toBeCloseTo(900, 1);
	for (const [x, z] of [
		[0, 0],
		[4.2, -7.9],
		[-11, 3.3],
	] as const)
		expect(heightAt(large, x * 100, z * 100)).toBeCloseTo(
			heightAt(small, x, z) * 100,
			2,
		);
});

test("a height is read at metres from the middle, between the cells and past the edge", () => {
	// Rises by 1 a cell along x and by 10 along z.
	const field: Field = {
		cells: 4,
		metres: 8,
		height: Float32Array.from(
			{ length: 16 },
			(_, i) => (i % 4) + 10 * ((i / 4) | 0),
		),
	};
	expect(heightAt(field, -3, -3)).toBe(0);
	expect(heightAt(field, -1, 1)).toBeCloseTo(21, 5);
	expect(heightAt(field, 0, 0)).toBeCloseTo(16.5, 5);
	expect(heightAt(field, -99, 1)).toBeCloseTo(20, 5);
	expect(heightAt(field, 99, 99)).toBeCloseTo(33, 1);
});

test("a value out of its range is told of by its name, with how far it may go", () => {
	const { range, volcano, breached } = mountainKinds;
	const told = (values: Mountain, seed = 1) => {
		try {
			mountain({ cells: 128, ...values }, seed);
		} catch (error) {
			expect(error).toBeInstanceOf(RangeError);
			return (error as RangeError).message;
		}
	};
	expect(told(range)).toBeUndefined();
	expect(told({ ...range, peak: 8000 })).toBe(
		"peak goes from 81.92 to 4096, not 8000",
	);
	// How high it may be hangs on how it is built, and on how large the square is.
	expect(told({ ...volcano, peak: 200 })).toBe(
		"peak goes from 327.68 to 2129.92, not 200",
	);
	expect(told({ ...volcano, peak: 200, bed: 7, metres: 1000 })).toBeUndefined();
	expect(told({ ...range, peak: NaN })).toStartWith("peak goes ");
	expect(told({ ...range, ice: 400 })).toBe("ice goes from 0 to 165, not 400");
	expect(told({ ...range, rest: [5, 46] })).toBe(
		"rest goes from 14 to 76, not 5",
	);
	expect(told({ ...range, round: 2 })).toBe("round goes from 0 to 1, not 2");
	expect(told({ ...range, metres: 0 })).toBe("metres is a length, not 0");
	expect(told({ ...range, cells: 32 as 128 })).toBe(
		"cells is one of 128, 256, 512, 1024, not 32",
	);
	expect(told(range, 1.5)).toBe("the seed is a whole number, not 1.5");
	// Values may come from a file, where nothing holds them to their types.
	const loose = (values: object) => told({ ...range, ...values } as Mountain);
	expect(loose({ sharp: null })).toBe("sharp goes from 0.3 to 3, not null");
	expect(loose({ beds: undefined })).toBe(
		"beds goes from 0 to 30, not undefined",
	);
	expect(loose({ worn: undefined })).toBeUndefined();
	expect(loose({ rest: [40] })).toBe("rest is two numbers, not 40");
	expect(loose({ rest: ["35", "46"] })).toBe("rest goes from 14 to 76, not 35");
	expect(loose({ built: "volcano" })).toBe(
		"built is one of uplift, cone, neck, not volcano",
	);
	expect(loose({ built: "cone", top: "open" })).toBe(
		"top is one of crater, breached, caldera, not open",
	);
	expect(loose({ built: "cone", top: "" })).toStartWith("top is one of ");
	expect(told({ ...range, peak: 820, top: "caldera" })).toBe(
		"top is only for a cone, not for built uplift",
	);
	// Each within its range, but together too weak a cone for so deep a hollow, however sharp.
	for (const sharp of [1, 1.5, 2, 3])
		expect(told({ ...breached, rest: [14, 14], long: 3, sharp })).toStartWith(
			"the top is opened to below the foot",
		);
});

// (Ten at a time: each run has a time limit of its own, however busy the machine is.)
test.each([0, 10, 20, 30, 40, 50])(
	"whatever the values within their ranges, a mountain is sound or is told of: %d and on",
	(from) => {
		const tops = ["crater", "breached", "caldera"] as const;
		const highest = { crater: 0.26, breached: 0.24, caldera: 0.22 };
		let [made, stopped] = [0, 0];
		for (let i = from; i < from + 10; i++) {
			const random = randomOf(i, 77);
			const between = (a: number, b: number) => a + (b - a) * random();
			const cone = i % 2 ? tops[(i >> 1) % 3] : undefined;
			const metres = 10 ** between(1.5, 4.5);
			const peak =
				metres * (cone ? between(0.12, highest[cone]) : between(0.01, 0.5));
			const values: Mountain = {
				built: cone ? "cone" : "uplift",
				top: cone,
				peak,
				worn: between(0, 5),
				long: between(1, 4),
				single: random(),
				rest: [between(14, 76), between(14, 76)],
				beds: between(0, 30),
				bed: peak * between(0.005, 0.5),
				round: random(),
				sharp: between(0.3, 3),
				ice: peak * between(0, 0.1),
				step: random() < 0.5 ? 0 : peak * between(0, 0.3),
				cap: random() < 0.5 ? 0 : peak * between(0, 1),
				metres,
				cells: 128,
			};
			let field: Field;
			try {
				field = mountain(values, i);
			} catch (error) {
				expect((error as Error).message).toStartWith("the top is opened");
				expect(cone).toBeDefined();
				stopped++;
				continue;
			}
			made++;
			const { height } = field;
			expect(height.every((y) => y >= 0 && y < peak * 1.6)).toBe(true);
			for (let k = 0; k < 128; k++)
				for (const at of [k, 127 * 128 + k, k * 128, k * 128 + 127])
					expect(height[at]).toBe(0);
		}
		expect(made).toBeGreaterThan(stopped * 2);
	},
);

test("a rock is made alone, where there is nothing but the language", async () => {
	const alone = await aloneOf<{ rock: typeof rock }>("rock");
	const values = { ...rockForms.granite, heap: [7, 10] } as const;
	expect(Array.from(alone.rock(values, 7).position)).toEqual(
		Array.from(rock(values, 7).position),
	);
});

const widest = ({ position }: Mesh, axis: number) => {
	const along = position.filter((_, i) => i % 3 === axis);
	return (
		along.reduce((a, b) => Math.max(a, b)) -
		along.reduce((a, b) => Math.min(a, b))
	);
};

test("a rock is as large as is asked, and the same rock", () => {
	for (const values of [
		rockForms.granite,
		rockForms.basalt,
		{ ...rockForms.sandstone, heap: [4, 4] },
	] as Rock[]) {
		const small = rock(values, 3);
		const large = rock({ ...values, metres: 5 }, 3);
		expect(widest(small, 0)).toBeCloseTo(1, 5);
		expect(widest(large, 0)).toBeCloseTo(5, 4);
		expect(large.index).toEqual(small.index);
		expect(large.normal).toEqual(small.normal);
		expect(large.extra).toEqual(small.extra);
		expect(rock(values, 3)).toEqual(small);
		expect(rock(values, 4).position).not.toEqual(small.position);
	}
});

test("a rock's values out of their range are told of by name, and those of a heap are narrower", () => {
	const told = (values: Partial<Rock>, seed = 1) => {
		try {
			rock({ ...rockForms.basalt, ...values }, seed);
		} catch (error) {
			expect(error).toBeInstanceOf(RangeError);
			return (error as RangeError).message;
		}
	};
	for (const form of Object.values(rockForms))
		for (const heap of [undefined, [2, 20]] as const)
			expect(told({ ...form, heap })).toBeUndefined();
	expect(told({ bite: [0.2, 0.9] })).toBe("bite goes from 0 to 0.65, not 0.9");
	expect(told({ high: [1, 0.5] })).toBe(
		"high is the least and then the most, not 1,0.5",
	);
	expect(told({ chips: 2.5 })).toBe("chips is a whole number, not 2.5");
	expect(told({ chips: 0 })).toBeUndefined();
	expect(told({ chips: 0, heap: [3, 5] })).toBe(
		"chips goes from 3 to 40, not 0",
	);
	expect(told({ worn: 0.45, high: [0.3, 0.6] })).toBe(
		"worn goes from 0 to 0.3, not 0.45",
	);
	const beds = { count: [3, 5], step: 0.1, dip: 0.1 } as const;
	expect(told({ beds, worn: 0.1 })).toBe("worn goes from 0 to 0, not 0.1");
	expect(told({ beds: { ...beds, step: NaN } })).toBe(
		"beds.step goes from 0 to 0.25, not NaN",
	);
	expect(told({ heap: [1, 5] })).toBe("heap goes from 2 to 20, not 1");
	expect(told({ metres: -1 })).toBe("metres is a length, not -1");
	expect(told({ metres: 1e39 })).toBe("metres is a length, not 1e+39");
	expect(told({ high: [] as unknown as [number, number] })).toBe(
		"high is two numbers, not ",
	);
	expect(told({}, 0.5)).toBe("the seed is a whole number, not 0.5");
	// Each within its range, but together nothing is left above the ground.
	expect(
		told(
			{
				chips: 0,
				bite: [0, 0],
				lean: 0.8,
				high: [0.2, 0.2],
				deep: [0.3, 0.3],
			},
			11,
		),
	).toStartWith("nothing is left of the rock");
});

test("whatever the values within their ranges, one rock is closed down to its foot", () => {
	for (let i = 0; i < 200; i++) {
		const random = randomOf(i, 78);
		const between = (a: number, b: number) => a + (b - a) * random();
		const pair = (a: number, b: number): [number, number] => {
			const [p, q] = [between(a, b), between(a, b)];
			return p < q ? [p, q] : [q, p];
		};
		const [high, deep] = [pair(0.2, 3), pair(0.3, 3)];
		const { position, normal, index } = rock(
			{
				chips: Math.round(between(0, 40)),
				bite: pair(0, 0.65),
				lean: between(0, 0.8),
				high,
				deep,
				worn: between(0.01, Math.min(0.5, high[0], deep[0])),
				beds: null,
			},
			i,
		);
		expect([...position, ...normal].every(Number.isFinite)).toBe(true);
		// Worn, its faces share their corners: an edge with a face on one side only is an open one.
		const edges = new Set<string>();
		for (let k = 0; k < index.length; k++)
			edges.add(`${index[k]} ${index[k % 3 === 2 ? k - 2 : k + 1]}`);
		for (const edge of edges) {
			const [a, b] = edge.split(" ").map(Number) as [number, number];
			if (edges.has(`${b} ${a}`)) continue;
			expect(position[a * 3 + 1]).toBeLessThan(0);
			expect(position[b * 3 + 1]).toBeLessThan(0);
		}
	}
});

test("a jetty is made alone, where there is nothing but the language", async () => {
	const jettyOf = (kit: typeof made) => {
		const out = kit.works();
		kit.post(out, [0, 0, 0], 1.1, 0.07, { stuff: "bark", seed: 3 });
		kit.beam(out, [0, 1, 0], [2, 1, 0], [0.05, 0.3], { stuff: "plank" });
		kit.rope(out, [0, 1, 0], [2, 1, 0], 0.15, 0.015, { stuff: "rope" });
		return kit.meshOf(out);
	};
	const here = jettyOf(made);
	const alone = jettyOf(await aloneOf<typeof made>("works"));
	expect(Array.from(alone.position)).toEqual(Array.from(here.position));
	const corners = here.position.length / 3;
	expect(here.extra.look!.data).toHaveLength(corners * 4);
	expect(here.extra.grain!.data).toHaveLength(corners * 2);
	expect(here.index.every((k) => k < corners)).toBe(true);
	const first = made.stuffs[here.extra.look!.data[0]!];
	expect(first).toBe("bark");
});

/** The upper face of a board, or of a stone. */
const outline = [
	[1, 0, 1],
	[1.2, 0, -1],
	[-1, 0, -1.4],
] as const;
/** One of each piece. */
function everyPiece() {
	const out = made.works();
	const of = { stuff: "stone", seed: 5 } as const;
	const frame = made.frameAt([1, 0, 2], 0.4);
	const chance = randomOf(1, 79);
	made.beam(out, [0, 1, 0], [2, 1.2, 0], [0.05, 0.3], { ...of, rough: 0.02 });
	made.slab(out, outline, 0.1, { ...of, along: [1, 0, 0] });
	made.flag(out, outline, 0.03, { ...of, along: [1, 0, 0] });
	made.tube(
		out,
		[
			[[0, 0, 0], 0.2],
			[[0, 1, 0.3], 0],
		],
		{ ...of, lump: 0.2 },
	);
	made.rope(out, [0, 1, 0], [2, 1, 0], 0.2, 0.02, of);
	made.chain(out, [0, 1, 0], [2, 1, 0], 0.2);
	made.turned(
		out,
		[0, 0, 0],
		[
			[1, 0],
			[0.6, 1],
			[0, 1.2],
		],
		of,
	);
	made.post(out, [0, 0, 0], 1.2, 0.08, of, [0.1, 0]);
	made.block(out, frame, [0, 1, 0], [0.6, 0.3, 0.4], of, 0.2);
	made.archRing(
		out,
		frame,
		{ middle: 0, spring: 1, radius: 2, deep: 0.4, from: -1, to: 1, wedges: 9 },
		of,
		chance,
	);
	made.courses(
		out,
		frame,
		{
			from: 0,
			to: 3,
			low: 0,
			high: 1,
			course: 0.3,
			long: [0.4, 0.8],
			thick: 0.5,
			aside: 0,
			has: () => true,
		},
		of,
		chance,
	);
	made.trunk(out, [0, 0, 0], { radius: 0.8, high: 9, roots: 5 }, of);
	made.deadTree(
		out,
		[0, 0, 0],
		{ high: 7, radius: 0.2, spread: 0.5, forks: 2 },
		of,
	);
	return out;
}
test("each piece is sound, and there are none that go on for ever", () => {
	const { index } = made.meshOf(everyPiece());
	expect(index.length / 3).toBeGreaterThan(3000);
	const of = { stuff: "stone" } as const;
	const wall = {
		from: 0,
		to: 4,
		low: 0,
		high: 2,
		course: 0.3,
		long: [0.4, 0.8],
		thick: 0.5,
		aside: 0,
		has: () => false,
	} as const;
	const lay = (values: object) => () =>
		made.courses(
			made.works(),
			made.frameAt([0, 0, 0], 0),
			{ ...wall, ...values },
			of,
			() => 0.5,
		);
	expect(lay({})).not.toThrow();
	for (const values of [
		{ course: 0 },
		{ course: -1 },
		{ long: [0, 0] },
		{ high: Infinity },
		{ from: NaN },
		{ course: 1e-5 },
	])
		expect(lay(values)).toThrow(RangeError);
	const link = (sag: number, long: number) => () =>
		made.chain(made.works(), [0, 1, 0], [2, 1, 0], sag, long);
	for (const [sag, long] of [
		[0.1, 0],
		[NaN, 0.1],
	] as const)
		expect(link(sag, long)).toThrow("links");
	const dead = { high: 7, radius: 0.2, spread: 0.5 };
	for (const forks of [2.5, -1, 40])
		expect(() =>
			made.deadTree(made.works(), [0, 0, 0], { ...dead, forks }, of),
		).toThrow("forks");
	expect(() => made.post(made.works(), [0, 0, 0], 1, 0, of)).toThrow("radius");
	expect(() =>
		made.beam(made.works(), [0, 0, 0], [1, 0, 0], [0, 1], of),
	).toThrow("a beam's height is a length, not 0");
	// A board of no thickness has sides without a face, and one of less is inside out.
	const flat = { ...of, along: [1, 0, 0] } as const;
	for (const thick of [0, -0.1])
		expect(() => made.slab(made.works(), outline, thick, flat)).toThrow(
			`a slab's thickness is a length, not ${thick}`,
		);
	expect(() =>
		made.flag(made.works(), outline.slice(0, 2), 0.03, flat),
	).toThrow("corners of a flag goes from 3 ");
});
test.if(process.platform === "darwin")(
	"the pieces are to the last bit what they were",
	() => {
		expect(Bun.hash(JSON.stringify(everyPiece())).toString(16)).toBe(
			"9795ea759b09d33a",
		);
	},
);

test("a piece that came to nothing is told of, by what it is of", () => {
	const told = (add: (out: made.Works) => void) => {
		const out = made.works();
		add(out);
		return () => made.meshOf(out);
	};
	const of = { stuff: "plank" } as const;
	const upright = [
		[0, 0, 0],
		[0, 2, 0],
		[0.1, 0.1],
	] as const;
	expect(told((out) => made.beam(out, ...upright, of))).toThrow(
		"a piece of plank is flat",
	);
	expect(
		told((out) => made.beam(out, ...upright, { ...of, up: [1, 0, 0] })),
	).not.toThrow();
	expect(
		told((out) => made.beam(out, [1, 1, 1], [1, 1, 1], [1, 1], of)),
	).toThrow(RangeError);
	expect(
		told((out) =>
			made.turned(
				out,
				[0, 0, 0],
				[
					[1, 0],
					[NaN, 1],
				],
				of,
			),
		),
	).toThrow(RangeError);
	expect(
		told((out) =>
			made.post(out, [0, 0, 0], 1, 0.1, { stuff: "cheese" as "plank" }),
		),
	).toThrow("not in `stuffs`");
	expect(
		told((out) =>
			made.beam(out, [0, 0, 0], [1, 0, 0], [1, 1], { ...of, shade: NaN }),
		),
	).toThrow("no number");
	expect(made.meshOf(made.works()).index).toHaveLength(0);
});
