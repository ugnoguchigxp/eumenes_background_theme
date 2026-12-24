import { expect, test } from "bun:test";
import * as crags from "../src/algorithms/crag";
import { dune, duneKinds, heightAt } from "../src/algorithms/dune";
import type { Mesh } from "../src/algorithms/mesh";
import { rock, rockForms } from "../src/algorithms/rock";
import {
	lying,
	meshOf,
	randomOf,
	scatter,
	standing,
	type Pattern,
} from "../src/algorithms/scatter";
import { aloneOf } from "./alone";

/** What a call that is to be stopped says. */
function told(make: () => unknown) {
	try {
		make();
	} catch (error) {
		expect(error).toBeInstanceOf(RangeError);
		return (error as RangeError).message;
	}
	return "nothing";
}
const hashOf = (...lists: ArrayBufferView[]) =>
	Bun.hash(
		Buffer.concat(
			lists.map((l) => Buffer.from(l.buffer, l.byteOffset, l.byteLength)),
		),
	).toString(16);
const sound = ({ position, normal, index }: Mesh) => {
	expect(index.length).toBeGreaterThan(0);
	expect(position.every(Number.isFinite)).toBe(true);
	expect(index.every((k) => k < position.length / 3)).toBe(true);
	for (let i = 0; i < normal.length; i += 3)
		if (Math.abs(Math.hypot(...normal.subarray(i, i + 3)) - 1) > 1e-3)
			throw new Error(`corner ${i / 3} faces nowhere`);
};

const breaks = { block: [2.4, 1.6], push: 0.8, step: 0.5, seed: 4 } as const;
const feet = Array.from({ length: 7 }, (_, i) => ({
	x: i * 2,
	z: 0.4 * Math.sin(i),
	low: 0,
	high: 6,
}));
const arch = [
	[[-4, 0, 0], 1.4],
	[[0, 4, 0], 1.1],
	[[4, 0, 0], 1.4],
] as const;
/** One of each piece, in boxes of their own. */
const pieces = (made: typeof crags) => {
	const of = (add: (out: crags.Crag) => void) => {
		const out = made.crag();
		add(out);
		return made.meshOf(out);
	};
	return {
		wall: of((o) => made.whole(made.wall(o, feet, { ...breaks, lean: 0.1 }))),
		stack: of((o) =>
			made.whole(
				made.stack(o, { x: 0, z: 0, low: 0, high: 6, wide: 3 }, breaks),
			),
		),
		limb: of((o) => made.whole(made.limb(o, arch, breaks))),
		columns: of((o) => made.columns(o, feet, { wide: 0.6, deep: 2, seed: 4 })),
	};
};

test("crags, dunes and scattered things are made alone, where there is nothing but the language", async () => {
	const own = pieces(await aloneOf<typeof crags>("crag"));
	for (const [name, mesh] of Object.entries(pieces(crags))) {
		sound(mesh);
		expect(Array.from(own[name as keyof typeof own].position)).toEqual(
			Array.from(mesh.position),
		);
	}
	const low = { ...duneKinds.low, cells: 128 };
	const sand = await aloneOf<{ dune: typeof dune }>("dune");
	expect(Array.from(sand.dune(low, 7).height)).toEqual(
		Array.from(dune(low, 7).height),
	);
	const strewn = await aloneOf<{
		scatter: typeof scatter;
		randomOf: typeof randomOf;
	}>("scatter");
	expect(
		JSON.stringify(strewn.scatter(asked("pebbles"), strewn.randomOf(3))),
	).toBe(JSON.stringify(scatter(asked("pebbles"), randomOf(3))));
});

// (To the last bit only on the same engine, as in ./algorithms.test.ts.)
test.if(process.platform === "darwin")(
	"crags, dunes and scattered things are to the last bit what they were as the themes' own",
	() => {
		const found: Record<string, string> = {
			...Object.fromEntries(
				Object.entries(pieces(crags)).map(([name, { position, normal }]) => [
					name,
					hashOf(position, normal),
				]),
			),
			low: hashOf(dune({ ...duneKinds.low, cells: 256 }, 7).height),
			heap: hashOf(
				Float64Array.from(
					scatter(asked("heap"), randomOf(3)).flatMap((p) => [
						p.shape,
						...p.at,
						p.width,
						p.tall,
						...p.up,
						p.yaw,
						p.shade,
						p.seed,
					]),
				),
			),
		};
		expect(found).toEqual({
			wall: "eafa60810baaebb5",
			stack: "a128bfd2f8cc834d",
			limb: "af13f6228d74ffd0",
			columns: "b7340d6a6ed4e5e5",
			low: "d5d05cfc83e47cf",
			heap: "e9ac5909cf31c6fe",
		});
	},
);

test("a crag's values out of their range are told of by name, before it is begun", () => {
	const wall = (values: object, line: typeof feet = feet) =>
		told(() =>
			crags.whole(
				crags.wall(crags.crag(), line, { ...breaks, lean: 0, ...values }),
			),
		);
	expect(wall({})).toBe("nothing");
	expect(wall({ push: 1.7 })).toBe("push goes from 0 to 1.6, not 1.7");
	expect(wall({ block: [9, 9], push: 3.1 })).toStartWith(
		"push goes from 0 to 3,",
	);
	expect(wall({ block: [0, 1] })).toStartWith("block ");
	expect(wall({ step: 0 })).toStartWith("step ");
	expect(wall({ step: 0.0001 })).toContain("a larger step helps");
	expect(wall({ lean: 1.1 })).toStartWith("lean goes from -0.5 to 1");
	expect(wall({ seed: 0.5 })).toContain("seed");
	expect(wall({}, feet.slice(0, 1))).toStartWith("how many feet ");
	expect(wall({ block: [2] })).toStartWith("block is two numbers");
	expect(wall({}, [{ ...feet[0]!, x: Number.NaN }, feet[1]!])).toStartWith(
		"a foot's x ",
	);
	expect(wall({}, [feet[0]!, feet[0]!])).toContain("the way along the feet");
	expect(
		wall(
			{},
			feet.map((f) => ({ ...f, high: -1 })),
		),
	).toContain("the height over the feet");
	const stack = (values: object) =>
		told(() =>
			crags.whole(
				crags.stack(
					crags.crag(),
					{ x: 0, z: 0, low: 0, high: 6, wide: 3, ...values },
					breaks,
				),
			),
		);
	expect(stack({ stretch: 3 })).toStartWith("stretch goes from 0.4 to 2.5");
	expect(stack({ wide: 0.5 })).toBe("push goes from 0 to 0.5, not 0.8");
	expect(stack({ high: -2 })).toStartWith("high ");
	expect(stack({ x: undefined })).toStartWith("x ");
	expect(
		told(() => crags.whole(crags.limb(crags.crag(), [arch[0]], breaks))),
	).toStartWith("how many places of a line ");
	const columns = (values: object) =>
		told(() =>
			crags.columns(crags.crag(), feet, {
				wide: 0.6,
				deep: 2,
				seed: 4,
				...values,
			}),
		);
	expect(columns({ wide: 0 })).toStartWith("wide ");
	expect(columns({ wide: 1e-4 })).toStartWith("columns ");
	expect(columns({ ragged: 4 })).toBe("ragged goes from 0 to 3.42, not 4");
});

test("small columns stand up when their tops differ by less", () => {
	const small = feet.map((f) => ({
		...f,
		x: f.x / 10,
		z: f.z / 10,
		high: 0.6,
	}));
	const of = { wide: 0.06, deep: 3, seed: 2 };
	expect(told(() => crags.columns(crags.crag(), small, of))).toStartWith(
		"ragged ",
	);
	const out = crags.crag();
	crags.columns(out, small, { ...of, ragged: 0.2 });
	// Each side's corners come as foot, top.
	for (let i = 0; i < 8; i += 2)
		expect(out.position[i * 3 + 4]!).toBeGreaterThan(out.position[i * 3 + 1]!);
	sound(crags.meshOf(out));
});

test("what of a crag's feet no sound piece comes of is told of by its `meshOf`", () => {
	const made = (add: (out: crags.Crag) => void) => {
		const out = crags.crag();
		add(out);
		return told(() => crags.meshOf(out));
	};
	const but = (values: object) =>
		feet.map((f, i) => (i > 1 && i < 5 ? { ...f, ...values } : f));
	const wall = (values: object) =>
		made((o) =>
			crags.whole(crags.wall(o, but(values), { ...breaks, lean: 0 })),
		);
	const columns = (values: object, of: object = {}) =>
		made((o) =>
			crags.columns(o, but(values), { wide: 0.6, deep: 2, seed: 4, ...of }),
		);
	expect(wall({ high: 1 })).toBe("nothing");
	expect(wall({ high: -1 })).toBe("a foot's high -1 is not over its low 0");
	expect(wall({ rough: 50 })).toBe("a foot's rough goes from 0 to 1, not 50");
	expect(columns({ high: -1 })).toStartWith("a foot's high -1 ");
	expect(columns({ high: 0.4 })).toStartWith(
		"a column ends under its own foot",
	);
	expect(columns({ high: 0.4 }, { ragged: 0.1 })).toBe("nothing");
	expect(columns({ high: 0.4 }, { under: 1.2 })).toBe("nothing");
});

test("a limb is made round a bend, and one that would be flat somewhere is told of", () => {
	const limb = (...line: [number, number, number][]) => {
		const out = crags.crag();
		return told(() => {
			crags.whole(
				crags.limb(
					out,
					line.map((at) => [at, 1] as const),
					breaks,
				),
			);
			sound(crags.meshOf(out));
		});
	};
	expect(limb([0, 0, 0], [0, 6, 0])).toBe("nothing");
	expect(limb([0, 0, 0], [3, 3, 0], [6, 3, 2])).toBe("nothing");
	const bent = "the line of a limb bends too far round";
	expect(limb([0, 0, 0], [0, 0, 5], [4, 0, 5], [4, 0, 0])).toStartWith(bent);
	expect(limb([0, 0, 0], [4, 0, 0], [4, 4, 0], [0, 0, 0])).toStartWith(bent);
});

/** The steepest that sand lies, for each metre along. */
const STEEP = Math.tan((32.5 * Math.PI) / 180);

test.each([0, 1, 2, 3])(
	"whatever the values within their ranges, sand lies nowhere steeper than it can (%i)",
	(part) => {
		for (let i = part * 6; i < part * 6 + 6; i++) {
			const next = randomOf(i, 9);
			// One in three with every value at an end of its range.
			const from = (low: number, high: number) =>
				low + (high - low) * (i % 3 ? next() : Math.round(next()));
			const metres = 10 ** from(0, 4);
			const cells = 128;
			const field = dune(
				{
					metres,
					cells,
					lean: from(0, 1),
					swells: Array.from({ length: 1 + (i % 3) }, () => {
						const length = from((metres / cells) * 10, metres / 2);
						return {
							length,
							high: length * from(0, 0.3),
							uneven: from(0, 1),
							horns: from(0, 3),
							wander: from(0, 4),
						};
					}),
				},
				i,
			);
			const { height } = field;
			let steepest = 0;
			for (let k = 0; k < cells * cells; k++) {
				const row = k - (k % cells);
				const along = height[row + ((k + 1) % cells)]!;
				const down = height[(k + cells) % (cells * cells)]!;
				for (const y of [along, down])
					steepest = Math.max(steepest, Math.abs(y - height[k]!));
			}
			expect(steepest / (metres / cells) / STEEP).toBeLessThan(1.25);
			// Each edge meets the opposite one: read on past it, there is no step.
			for (const z of [-0.3, 0.1].map((t) => t * metres)) {
				const [a, b] = [0.4999, 0.5001].map((t) =>
					heightAt(field, t * metres, z),
				);
				expect(Math.abs(a! - b!)).toBeLessThan(metres / cells);
				expect(heightAt(field, 0.2 * metres, z)).toBeCloseTo(
					heightAt(field, -0.8 * metres, z),
					6,
				);
			}
		}
	},
	60_000,
);

test("dunes' values out of their range are told of by name", () => {
	const { low } = duneKinds;
	const [swell] = low.swells;
	const grown = (values: object, of: object = {}) =>
		told(() =>
			dune({ ...low, cells: 128, swells: [{ ...swell, ...of }], ...values }, 1),
		);
	expect(grown({})).toBe("nothing");
	expect(grown({ cells: 100 })).toStartWith("cells is one of 128, 256,");
	expect(grown({ metres: 0 })).toStartWith("metres ");
	expect(grown({ lean: -0.1 })).toStartWith("lean ");
	expect(grown({ swells: [] })).toStartWith("how many swells ");
	expect(grown({ swells: undefined })).toBe("swells is a list, not undefined");
	expect(grown({}, { length: 159 })).toStartWith(
		"a swell's length goes from 160 to 1024",
	);
	expect(grown({}, { length: 1100 })).toStartWith("a swell's length ");
	expect(grown({}, { high: 70 })).toStartWith(
		"a swell's high goes from 0 to 69,",
	);
	for (const name of ["uneven", "horns", "wander"])
		expect(grown({}, { [name]: 9 })).toStartWith(name);
	for (const kind of Object.values(duneKinds))
		expect(told(() => dune({ ...kind, cells: kind.cells / 4 }, 1))).toBe(
			"nothing",
		);
});

test("a swell as short as it may be is drawn as one a little longer is", () => {
	const across = (metres: number) => {
		const length = (metres / 128) * 10;
		const swell = { length, high: length / 10, uneven: 1, horns: 1, wander: 1 };
		const { height } = dune(
			{ metres, cells: 128, lean: 0.3, swells: [swell] },
			5,
		);
		let steps = 0;
		for (let k = 128; k < height.length; k++)
			steps += Math.abs(height[k]! - height[k - 128]!);
		return steps / height.length / metres;
	};
	// (On a square of 120.32 metres the shortest comes to a hair less than ten cells.)
	expect(across(120.32) / across(120.33)).toBeCloseTo(1, 2);
});

const stones = [0, 1, 2].map((k) => rock(rockForms.granite, k));
const heaps = [rock({ ...rockForms.granite, heap: [7, 8] }, 1)];
const hills = (x: number, z: number) => 0.8 * Math.sin(x * 0.5) + 0.005 * z * z;
function asked(pattern: Pattern) {
	return {
		pattern,
		at: [2, 1],
		across: 5,
		shapes: stones.map(standing),
		heaps: heaps.map(standing),
		ground: hills,
	} as const;
}

test("whatever is strewn leaves no light under it, and is one sound shape", () => {
	const all = [...stones, ...heaps];
	for (const pattern of ["single", "heap", "outcrop", "pebbles"] as const)
		for (let seed = 0; seed < 20; seed++) {
			const places = scatter(asked(pattern), randomOf(seed));
			for (const own of places) {
				const { place } = lying(own);
				for (const corner of standing(all[own.shape]!).foot) {
					const [x, y, z] = place(corner);
					expect(y).toBeLessThan(hills(x, z));
				}
			}
			if (!places.length) continue;
			const mesh = meshOf(places, all);
			sound(mesh);
			expect(mesh.index).toHaveLength(
				places.reduce((sum, p) => sum + all[p.shape]!.index.length, 0),
			);
			for (const { size, data } of Object.values(mesh.extra))
				expect(data).toHaveLength((mesh.position.length / 3) * size);
			expect(mesh.extra.shade!.data[0]).toBeCloseTo(places[0]!.shade, 6);
		}
});

test("anything that stands on y = 0 can be strewn, not only rocks", () => {
	const spike: Mesh = {
		position: Float32Array.of(-0.5, -0.1, 0, 0.5, -0.1, 0, 0, 1, 0),
		normal: Float32Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1),
		index: Uint32Array.of(0, 1, 2),
		extra: {},
	};
	expect(standing(spike).high).toBe(1);
	expect(standing(spike).foot).toHaveLength(2);
	const places = scatter(
		{
			pattern: "pebbles",
			at: [0, 0],
			across: 4,
			shapes: [standing(spike)],
			ground: () => 3,
		},
		randomOf(1),
	);
	expect(places.length).toBeGreaterThan(10);
	for (const { at } of places) expect(at[1]).toBeLessThan(3);
	sound(meshOf(places, [spike]));
});

test("what stands flat on y = 0 is let into the ground too", () => {
	const ground = (x: number, z: number) => -0.3 * (x * x + z * z);
	const plate: Mesh = {
		position: Float32Array.of(-0.5, 0, -0.5, 0.5, 0, -0.5, 0, 0, 0.5, 0, 1, 0),
		normal: Float32Array.of(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0),
		index: Uint32Array.of(0, 1, 2),
		uv: new Float32Array(8),
		extra: {},
	};
	const [own] = scatter(
		{
			pattern: "single",
			at: [0, 0],
			across: 1.5,
			shapes: [standing(plate)],
			ground,
		},
		randomOf(2),
	);
	const { place } = lying(own!);
	for (const corner of standing(plate).foot) {
		const [x, y, z] = place(corner);
		expect(y).toBeLessThan(ground(x, z));
	}
	expect(meshOf([own!], [plate]).uv).toHaveLength(8);
	// Shapes that know different things of their corners do not go into one, but may stand by unlaid.
	expect(told(() => meshOf([own!], [plate, stones[0]!]))).toBe("nothing");
	expect(
		told(() => meshOf([own!, { ...own!, shape: 1 }], [plate, stones[0]!])),
	).toBe(
		"shape 1 does not know the same of its corners as shape 0: open, not uv",
	);
	for (const [name, value] of [
		["tall", 0],
		["width", Number.NaN],
		["up", [0, 2, 0]],
	] as const)
		expect(
			told(() =>
				meshOf([{ ...own!, [name]: value } as typeof own & {}], [plate]),
			),
		).toStartWith(name);
});

test("what cannot be strewn is told of by name", () => {
	const strewn = (values: object) =>
		told(() => scatter({ ...asked("heap"), ...values }, randomOf(1)));
	expect(strewn({})).toBe("nothing");
	expect(strewn({ pattern: "row" })).toStartWith("pattern is one of single,");
	expect(strewn({ across: 0 })).toStartWith("across ");
	expect(strewn({ at: [0, Number.NaN] })).toStartWith("at ");
	expect(strewn({ shapes: [] })).toStartWith("how many shapes ");
	expect(strewn({ heaps: [] })).toContain("give `heaps`");
	expect(strewn({ shape: 4 })).toStartWith("shape goes from 0 to 3");
	expect(strewn({ ground: () => Number.NaN })).toContain("no number");
	expect(
		strewn({ shapes: [{ foot: [], high: 1 }], pattern: "single", heaps: [] }),
	).toStartWith("shape 0 has no corner");
	expect(told(() => meshOf(scatter(asked("heap"), randomOf(1)), []))).toContain(
		"there is no shape",
	);
});
