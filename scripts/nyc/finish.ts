/** What the city's materials look like (../../src/algorithms/nyc knows them by name alone), as any program can show them: a colour at each corner, and a few plain materials. */
import type { Mesh } from "../../src/algorithms/mesh";
import { stuffs, type Stuff } from "../../src/algorithms/nyc";

/** How it takes the light: glass, metal, or anything dull. */
export const finishes = {
	dull: { rough: 0.88, metal: 0 },
	metal: { rough: 0.45, metal: 0.55 },
	glass: { rough: 0.12, metal: 0.35 },
} as const;
export type Finish = keyof typeof finishes;

type Of = {
	finish: Finish;
	tints: readonly (readonly [number, number, number])[];
};
/** Colours as one picks them (sRGB), all with a good deal of grey in them; of several, a building has one. */
const looks: Record<Stuff, Of> = {
	smoked: {
		finish: "glass",
		tints: [
			[0.24, 0.22, 0.2],
			[0.2, 0.22, 0.24],
		],
	},
	grey: { finish: "glass", tints: [[0.3, 0.33, 0.35]] },
	blue: { finish: "glass", tints: [[0.38, 0.46, 0.51]] },
	pale: { finish: "glass", tints: [[0.48, 0.55, 0.57]] },
	shop: { finish: "glass", tints: [[0.42, 0.44, 0.45]] },
	bronze: {
		finish: "metal",
		tints: [
			[0.33, 0.28, 0.23],
			[0.24, 0.24, 0.25],
			[0.38, 0.33, 0.28],
		],
	},
	aluminium: {
		finish: "metal",
		tints: [
			[0.62, 0.65, 0.67],
			[0.5, 0.54, 0.57],
		],
	},
	granite: {
		finish: "dull",
		tints: [
			[0.58, 0.5, 0.46],
			[0.52, 0.51, 0.5],
			[0.63, 0.59, 0.53],
		],
	},
	brick: {
		finish: "dull",
		tints: [
			[0.47, 0.38, 0.34],
			[0.59, 0.52, 0.46],
			[0.42, 0.35, 0.32],
			[0.66, 0.62, 0.56],
		],
	},
	concrete: {
		finish: "dull",
		tints: [
			[0.63, 0.61, 0.58],
			[0.56, 0.55, 0.53],
			[0.69, 0.66, 0.61],
		],
	},
	limestone: {
		finish: "dull",
		tints: [
			[0.71, 0.68, 0.62],
			[0.67, 0.66, 0.64],
		],
	},
	slab: {
		finish: "dull",
		tints: [
			[0.72, 0.72, 0.7],
			[0.61, 0.62, 0.62],
		],
	},
	steel: { finish: "metal", tints: [[0.3, 0.31, 0.32]] },
	roof: {
		finish: "dull",
		tints: [
			[0.4, 0.39, 0.38],
			[0.52, 0.51, 0.49],
		],
	},
	timber: { finish: "dull", tints: [[0.38, 0.32, 0.28]] },
	paving: { finish: "dull", tints: [[0.55, 0.54, 0.52]] },
};

/** One material's share of a shape. */
export type Finished = {
	finish: Finish;
	position: Float32Array<ArrayBuffer>;
	normal: Float32Array<ArrayBuffer>;
	/** Linear light, as a file holds it. */
	colour: Float32Array<ArrayBuffer>;
	index: Uint32Array<ArrayBuffer>;
};
/** The shape in its colours, parted by how it takes the light. A flat wall whose windows are to be drawn has, all over, the colour that wall and windows have together: from far away that is what is seen of them. */
export function finished({ position, normal, index, extra }: Mesh): Finished[] {
	const look = extra.look!.data;
	const drawn = extra.window!.data;
	/** Linear light. */
	const tintOf = (stuff: number, seed: number) => {
		const { tints } = looks[stuffs[stuff]!];
		return tints[
			Math.min(tints.length - 1, Math.floor(seed * tints.length))
		]!.map((v) => v ** 2.2);
	};
	/** How much of a wall its windows are. */
	const glassOf = (corner: number) => {
		const [, wide, from, to] = drawn.subarray(corner * 4, corner * 4 + 4);
		return wide! * (to! - from!);
	};
	const finishOf = (corner: number) =>
		glassOf(corner) > 0.5 ? "glass" : looks[stuffs[look[corner * 4]!]!].finish;
	return (Object.keys(finishes) as Finish[]).flatMap((finish) => {
		const renamed = new Map<number, number>();
		const own: number[] = [];
		for (let t = 0; t < index.length; t += 3)
			if (finishOf(index[t]!) === finish)
				for (let k = 0; k < 3; k++) {
					const corner = index[t + k]!;
					let to = renamed.get(corner);
					if (to === undefined) renamed.set(corner, (to = renamed.size));
					own.push(to);
				}
		if (!own.length) return [];
		const part = {
			position: new Float32Array(renamed.size * 3),
			normal: new Float32Array(renamed.size * 3),
			colour: new Float32Array(renamed.size * 3),
		};
		for (const [from, to] of renamed) {
			const [stuff, shade, seed, open] = look.subarray(from * 4, from * 4 + 4);
			const wall = tintOf(stuff!, seed!);
			const glass = tintOf(drawn[from * 4]!, seed!);
			const much = glassOf(from);
			for (let k = 0; k < 3; k++) {
				part.position[to * 3 + k] = position[from * 3 + k]!;
				part.normal[to * 3 + k] = normal[from * 3 + k]!;
				const both = wall[k]! * shade! * (1 - much) + glass[k]! * much;
				part.colour[to * 3 + k] = Math.min(1, both * open!);
			}
		}
		return [{ finish, ...part, index: Uint32Array.from(own) }];
	});
}
