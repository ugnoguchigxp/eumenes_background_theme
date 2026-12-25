/**
 * What a pallet rack is put together from: the frame that stands between two bays, and the two beams of one shelf.
 * Metres, +y up, +z towards the aisle, from the floor under the middle of a bay's face. A row of n bays takes n + 1
 * frames and, but for the lowest pallets, which stand on the floor, n pairs of beams to a shelf.
 */
import { Stuff } from "../../src/parts/models/read";
import { add, cross, scale, sub, unit, type V } from "../../src/parts/vector";
import type { Joint } from "../models/standard";
import type { Parted } from "./blocks";

/** As the program that reckons with it has it: Kakudo's src/kakudo/ts/visibility/site.ts, but for the posts. */
export const rack = {
	/** From the middle of one bay to that of the next. */
	bay: 1.33,
	deep: 1.1,
	/** The top of the first shelf's beams. */
	shelf: 1.9,
	beam: { high: 0.12, deep: 0.05 },
	post: { wide: 0.08, deep: 0.07, high: 4 },
} as const;

const [post, shelf]: [Joint, Joint] = [
	{ name: "frame", at: [-rack.bay / 2, 0, 0] },
	{ name: "beam", at: [0, rack.shelf, 0] },
];
export const joints: readonly Joint[] = [post, shelf];

const steel: V = [0.26, 0.32, 0.38];
const zinc: V = [0.5, 0.51, 0.51];
const orange: V = [0.57, 0.39, 0.26];
const hole: V = [0.07, 0.08, 0.09];

/** Flat faces about a joint, each painted in as many pieces as `cuts` part it in and shipped as one. */
function faces({ at: middle }: Joint) {
	const [position, normal, paint, look]: number[][] = [[], [], [], []];
	const few: number[] = [];
	/** From `at` along `u` and then `v`, turned to where one sees v to the left of u. `inked`: the paint of a piece. */
	const face = (
		at: V,
		u: V,
		v: V,
		inked: V | ((i: number, j: number) => V),
		cuts: readonly [readonly number[], readonly number[]] = [
			[0, 1],
			[0, 1],
		],
	) => {
		const way = unit(cross(u, v));
		const [m, n] = [cuts[0].length - 1, cuts[1].length - 1];
		const from = position!.length / 3;
		for (let i = 0; i < m; i++)
			for (let j = 0; j < n; j++) {
				const ink = typeof inked === "function" ? inked(i, j) : inked;
				for (const [a, b] of [
					[0, 0],
					[1, 0],
					[1, 1],
					[0, 0],
					[1, 1],
					[0, 1],
				] as const) {
					const [along, up] = [cuts[0][i + a]!, cuts[1][j + b]!];
					const p = add(at, add(scale(u, along), scale(v, up)));
					position!.push(...add(middle, p));
					normal!.push(...way);
					paint!.push(...ink, 0);
					look!.push(ink === hole ? Stuff.rubber : Stuff.paint, 1, 0, 0);
				}
			}
		const first = (i: number, j: number) => from + (i * n + j) * 6;
		const [a, b] = [first(0, 0), first(m - 1, 0) + 1];
		const [c, d] = [first(m - 1, n - 1) + 2, first(0, n - 1) + 5];
		few.push(a, b, c, a, c, d);
	};
	const done = (): Parted => ({
		position: Float32Array.from(position!),
		normal: Float32Array.from(normal!),
		index: Uint32Array.from({ length: position!.length / 3 }, (_, i) => i),
		few: Uint32Array.from(few),
		extra: {
			aPaint: { size: 4, data: Float32Array.from(paint!) },
			aLook: { size: 4, data: Float32Array.from(look!) },
		},
	});
	return { face, done };
}
type Face = ReturnType<typeof faces>["face"];

/** The four sides of a bar from `a` to `b`, `wide` along x and `thick` across. Its ends are in what it is fixed to. */
function bar(face: Face, a: V, b: V, wide: number, thick: number, ink: V) {
	const along = sub(b, a);
	const x: V = [wide / 2, 0, 0];
	const y = scale(unit(cross(along, x)), thick / 2);
	const corners = [add(x, y), sub(y, x), scale(add(x, y), -1), sub(x, y)];
	for (const [i, corner] of corners.entries())
		face(add(a, corner), sub(corners[(i + 1) % 4]!, corner), along, ink);
}

/** Two posts on their feet, and the bars that go to and fro between them; from the floor before the front one. */
export function frame(): Parted {
	const { face, done } = faces(post);
	const { wide, deep, high } = rack.post;
	// The holes the beams hang in, two and two all the way up, on the sides that look out.
	const [pitch, tall] = [0.075, 0.034];
	const rows = Math.floor(high / pitch);
	const ups = [0];
	for (let i = 0; i < rows; i++) {
		const middle = (i + 0.5) * pitch;
		ups.push((middle - tall / 2) / high, (middle + tall / 2) / high);
	}
	const holes = [
		[0, 0.17, 0.33, 0.67, 0.83, 1],
		[...ups, 1],
	] as const;
	const inked = (i: number, j: number) => (i % 2 && j % 2 ? hole : steel);
	// (The back one is the front one, turned about.)
	for (const [z, s] of [
		[0, 1],
		[-rack.deep, -1],
	] as const) {
		const [x, d]: [V, V] = [
			[s * wide, 0, 0],
			[0, 0, -s * deep],
		];
		const up: V = [0, high, 0];
		const at: V = [(-s * wide) / 2, 0, z];
		const across = add(at, add(x, d));
		face(at, x, up, inked, holes);
		face(add(at, x), d, up, steel);
		face(across, scale(x, -1), up, steel);
		face(add(at, d), scale(d, -1), up, steel);
		face(add(at, up), x, d, steel);
		// The plate it stands on. (It stands out a little: in one plane with the post's face the two would flicker.)
		const [half, out, thick] = [0.06, 0.002, 0.008];
		const long = -s * (0.11 + out);
		const foot: V = [-s * half, 0, z + s * out];
		const [fx, fz]: [V, V] = [
			[2 * s * half, 0, 0],
			[0, 0, long],
		];
		const fy: V = [0, thick, 0];
		face(add(foot, fy), fx, fz, zinc);
		face(foot, fx, fy, zinc);
		face(add(foot, fx), fz, fy, zinc);
		face(add(foot, add(fx, fz)), scale(fx, -1), fy, zinc);
		face(add(foot, fz), scale(fz, -1), fy, zinc);
	}
	const [low, top, many] = [0.16, high - 0.14, 4];
	const [near, far] = [-deep + 0.01, deep - rack.deep - 0.01];
	const level = (y: number) =>
		bar(face, [0, y, near], [0, y, far], 0.02, 0.036, zinc);
	level(low - 0.05);
	level(top + 0.05);
	for (let i = 0; i < many; i++) {
		const [a, b] = [i, i + 1].map((k) => low + ((top - low) * k) / many);
		const [from, to] = i % 2 ? [far, near] : [near, far];
		bar(face, [0, a!, from], [0, b!, to], 0.02, 0.036, zinc);
	}
	return done();
}

/** The beams before and behind, and the plates they hang on the posts with; from the middle of what they carry. */
export function beam(): Parted {
	const { face, done } = faces(shelf);
	const { high, deep } = rack.beam;
	const long = rack.bay - rack.post.wide;
	for (const [z, s] of [
		[0, 1],
		[-rack.deep, -1],
	] as const) {
		const at: V = [(-s * long) / 2, 0, z];
		const [x, d]: [V, V] = [
			[s * long, 0, 0],
			[0, 0, -s * deep],
		];
		const down: V = [0, -high, 0];
		const up = scale(down, -1);
		face(add(at, down), x, up, orange);
		face(at, x, d, orange);
		face(add(at, add(x, add(d, down))), scale(x, -1), up, orange);
		face(add(at, add(d, down)), x, scale(d, -1), orange);
		// (On the post alone, or one would see it from behind; the other half of that is the next bay's.)
		const [plate, tall] = [rack.post.wide / 2 - 0.002, 0.19];
		const out = rack.bay / 2 - 0.002;
		for (const left of [-out, out - plate])
			face(
				[s > 0 ? left : left + plate, 0.02 - tall, z + s * 0.002],
				[s * plate, 0, 0],
				[0, tall, 0],
				orange,
			);
	}
	return done();
}
