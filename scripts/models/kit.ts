/**
 * What a recipe (../recipes) puts things together with. Each takes a shape as the algorithms or a part make it, and
 * says what it is seen as; nothing is painted before all of it is there (../recipe.ts).
 */
import { heightAt, type Field } from "../../src/algorithms/field";
import type { Mesh } from "../../src/algorithms/mesh";
import { randomOf } from "../../src/algorithms/random";
import { mix, unit, type V } from "../../src/algorithms/vector";
import { meshOf, type Works } from "../../src/algorithms/works";
import type { RockName } from "../../src/parts/rocks/kinds";
import { scatter, type Pattern } from "../../src/parts/rocks/scatter";
import type { Rock } from "../../src/parts/rocks/surface";
import { geometryOf, SOFT } from "../../src/parts/rocks/three";
import { modelOf, type Kind } from "../../src/parts/trees/species";
import { landShapes, waterShape } from "./land";
import { treeShapes } from "./plants";
import { loosened, shapeOf, type Shape } from "./shape";
import type { SkinName } from "./skins";
import { shadeOf } from "./skins/rock";
import { tiled, unwrap } from "./unwrap";

/** One material's share of a thing, ready to be painted. */
export type Part = {
	name: string;
	/** With its places on the pictures, and what is laid over them. */
	shape: Shape;
	skin: SkinName;
	/** Pictures `metres` wide that lie side by side; or one of `sheet`, on which each place is once. */
	on: { metres: number; side: number } | { sheet: Shape; side: number };
	/** Picture elements to a metre, as painted; how far a face is drawn out. */
	density: number;
	stretch: number;
	/** One sees through it. */
	clear?: boolean;
	/** As in ./standard.ts. */
	cutoff?: number;
	/** Its faces look both ways, whatever its normals say. */
	twofold?: boolean;
	/** The part's own shader draws the same shape: it is held against that. */
	held?: boolean;
};

/** Metres that a picture which lies side by side is wide. */
const WIDE = { sand: 2.5, turf: 2.2, rock: 2, ripples: 6 } as const;

/** Metres of water before a shore. */
const BEFORE = 1.5;

/** Seen small, a spray's needles and the gaps between them run into one half-clear grey: cut at a half, the tree would be bare from afar. */
const THIN = 0.25;

/** `draft`: small pictures and a coarse ground, to look at soon. */
export function kit(draft: boolean) {
	const side = draft ? 256 : 1024;
	const parts: (Part | Promise<Part[]>)[] = [];
	const rocky = new Map<RockName, Rock[]>();
	let trees = 0;
	const lying = (
		metres: number,
		wide = side,
	): Pick<Part, "on" | "density"> => ({
		on: { metres, side: wide },
		density: wide / metres,
	});
	/** For the recipe. */
	const hands = {
		/**
		 * A round piece of the land, in turf where that grows, standing in water `sea` high. Answers with the land, to
		 * put things on; how rocks fall there goes by `seed`.
		 */
		land(field: Field, { sea, seed }: { sea: number; seed: number }) {
			const layers = landShapes(field, sea, draft ? 96 : 224, WIDE);
			const around = waterShape(field, sea, draft ? 40 : 72, WIDE.ripples);
			parts.push(
				layers.then(({ sand, turf, stretch }) => [
					{
						name: "sand",
						shape: sand,
						skin: "sand",
						...lying(WIDE.sand),
						stretch,
						held: true,
					},
					{
						name: "turf",
						shape: turf,
						skin: "turf",
						...lying(WIDE.turf),
						stretch,
						held: true,
					},
				]),
				around.then((shape) => [
					{
						name: "water",
						shape,
						skin: "ripples",
						...lying(WIDE.ripples, side / 2),
						stretch: 1,
						clear: true,
					},
				]),
			);
			const random = randomOf(seed, 1);
			const ground = (x: number, z: number) => heightAt(field, x, z);
			return {
				/** The place on the ground there; `under`: so far in it. */
				at: (x: number, z: number, under = 0): V => [
					x,
					ground(x, z) - under,
					z,
				],
				/**
				 * How far one goes along x from the middle, `z` to the side of it, until the land is about to go under. The
				 * water goes on to half the land's width, by this much at the least.
				 */
				shore(z: number) {
					for (let x = 0; x < field.metres / 2 - BEFORE; x += 0.1)
						if (ground(x, z) <= sea + 0.15) return x;
					throw new Error(`the land has no shore ${z} m aside`);
				},
				/** Rocks as they lie about, `across` metres in all (../../src/parts/rocks/scatter.ts); `x` and `z`: in shares of the land's width. */
				strewn(
					kind: RockName,
					pattern: Pattern,
					across: number,
					x: number,
					z: number,
				) {
					const at = [x * field.metres, z * field.metres] as const;
					hands.rocks(scatter({ kind, pattern, at, across, ground, random }));
				},
			};
		},
		/** Rocks where they lie. */
		rocks(rocks: readonly Rock[]) {
			for (const [kind, own] of Map.groupBy(rocks, ({ kind }) => kind))
				rocky.set(kind, [...(rocky.get(kind) ?? []), ...own]);
		},
		/** A tree with its foot at `at`; which of its kind's models, `seed` says. */
		tree(kind: Kind, at: V, seed = 0, yaw = seed) {
			const model = modelOf(kind, seed);
			const { wood, leaves, sheet } = treeShapes(model, at, yaw);
			const nth = trees++ ? `-${trees}` : "";
			parts.push(
				{
					name: `wood${nth}`,
					shape: wood,
					skin: `bark-${model}`,
					...lying(1, 256),
					stretch: 1,
				},
				{
					name: `leaves${nth}`,
					shape: leaves,
					skin: `sprays-${model}`,
					on: { sheet, side: draft ? 512 : 1024 },
					density: 0,
					stretch: 1,
					twofold: true,
					cutoff: THIN,
				},
			);
		},
		/** What is built, piece by piece (../../src/algorithms/works). */
		built(works: Works) {
			const own = unwrap(meshOf(works), draft ? [512] : [1024, 2048], 220);
			const { shape, side, density, stretch } = own;
			parts.push({
				name: "built",
				shape,
				skin: "works",
				on: { sheet: shape, side },
				density,
				stretch,
				held: true,
			});
		},
	};
	return {
		hands,
		/** All that has been put there. */
		async parts(): Promise<Part[]> {
			const stones = [...rocky].map(([kind, rocks]): Part => {
				const { shape, stretch } = tiled(rockShapes(rocks), WIDE.rock);
				return {
					name: `rock-${kind}`,
					shape,
					skin: `rock-${kind}`,
					...lying(WIDE.rock),
					stretch,
					held: true,
				};
			});
			const all = [...(await Promise.all(parts)).flat(), ...stones];
			for (const [i, { name }] of all.entries())
				if (all.findIndex((other) => other.name === name) !== i)
					throw new Error(`${name} is there twice: put it there all at once`);
			return all;
		},
	};
}
export type Hands = ReturnType<typeof kit>["hands"];

/** Rocks as they lie, each face its own; a sharp one's edges as soft as in the part's shader. */
function rockShapes(rocks: readonly Rock[]): Mesh {
	const { index, position, normal, extra } = loosened(
		shapeOf(geometryOf(rocks), ["aRock", "aRound"]),
	);
	const { aRock, aRound } = extra as Record<
		"aRock" | "aRound",
		Mesh["extra"][string]
	>;
	const at = (list: Float32Array, i: number): V => [
		list[i * 3]!,
		list[i * 3 + 1]!,
		list[i * 3 + 2]!,
	];
	const tint = new Float32Array(position.length);
	for (let i = 0; i < position.length / 3; i++) {
		const t = i - (i % 3);
		const [a, b, c] = [
			at(position, t),
			at(position, t + 1),
			at(position, t + 2),
		];
		const [p, q] = [b, c].map((end) => end.map((v, k) => v - a[k]!)) as [
			number[],
			number[],
		];
		const face = unit([
			p[1]! * q[2]! - p[2]! * q[1]!,
			p[2]! * q[0]! - p[0]! * q[2]!,
			p[0]! * q[1]! - p[1]! * q[0]!,
		]);
		const own = at(normal, i);
		const soft = mix(SOFT, 1, aRound.data[i]!);
		normal.set(
			unit([
				mix(face[0], own[0], soft),
				mix(face[1], own[1], soft),
				mix(face[2], own[2], soft),
			]),
			i * 3,
		);
		const [, shade, , open] = aRock.data.subarray(i * 4, i * 4 + 4);
		tint.fill(shadeOf(shade!, open!) ** 2.2, i * 3, i * 3 + 3);
	}
	return {
		position,
		normal,
		index,
		extra: { aRock, tint: { size: 3, data: tint } },
	};
}
