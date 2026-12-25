/**
 * A garment in the making: corners with their place in the picture and the part of the body they go
 * with, sewn into bands, and the weights that let it move with the body.
 */
import { facing, type Art, type Held, type Piece } from "./piece";
import { hems, type Rig } from "./rig";
import {
	add,
	type Anatomy,
	clamp,
	sub,
	unit,
	type V3,
	type Cloud,
	mix,
} from "./wear-body";

/**
 * How cloth hangs about the legs: "skirt" is before and behind them both, and "wrap" lies round them; at the sides
 * they go along with the leg that is there. "short" ends over the knees: each thigh has its half.
 */
type Hanging = "skirt" | "wrap" | "short";
/** Which part of the body a corner takes its weights from. */
export type Part =
	| "torso"
	| Hanging
	| "armL"
	| "armR"
	| "legL"
	| "legR"
	| "neck"
	/** Half the body's, half the arm's. */
	| "capL"
	| "capR";

export const isHanging = (part: Part): part is Hanging =>
	part === "skirt" || part === "wrap" || part === "short";

/** How high the knee is of the middling body. */
export const KNEE = 0.465;

/** Dots of the picture to a metre, and the picture's sides. */
export const ppm = 560;
export const sheet = 1024;
/** Where a chart lies in the picture: its left top, and what lies there in metres. */
export interface Chart {
	x: number;
	y: number;
	left: number;
	top: number;
}
export const charts = {
	body: { x: 0, y: 0, left: -0.5, top: 1.56 },
	sleeve: { x: 570, y: 0, left: -0.2, top: 0.02 },
	leg: { x: 570, y: 400, left: -0.3, top: 1.07 },
	hips: { x: 0, y: 772, left: -0.5, top: 1.14 },
	/** What stands off the side of a leg. */
	pocket: { x: 916, y: 740, left: -0.112, top: 0.68 },
} satisfies Record<string, Chart>;
/** Strips of the picture with drawn edges, for what lies on the cloth: across is x, along is y. */
export const strips = {
	collar: { x: 806, y: 58, wide: 90, long: 320 },
	lapel: { x: 912, y: 58, wide: 90, long: 320 },
	sash: { x: 920, y: 400, wide: 60, long: 320 },
};
export type Strip = keyof typeof strips;
/** Plain patches of the picture, for small things of one colour. */
export const patches = { main: 0, trim: 1, dark: 2, metal: 3 } as const;
export type Patch = keyof typeof patches;
export const patchAt = (patch: Patch): [number, number] => [
	815 + 52 * patches[patch],
	25,
];

export class Cloth {
	readonly at: number[] = [];
	readonly uv: number[] = [];
	readonly index: number[] = [];
	readonly part: Part[] = [];
	/** How much of the drawn line goes round each corner. */
	readonly line: number[] = [];
	/** The corner whose weights this one copies, or -1. */
	readonly twin: number[] = [];
	/** Corners lit as if they looked another way, and how much so: what is drawn flat is not all round. */
	readonly lit = new Map<number, [V3, number]>();
	get count() {
		return this.part.length;
	}
	point(i: number): V3 {
		return [this.at[i * 3]!, this.at[i * 3 + 1]!, this.at[i * 3 + 2]!];
	}
	private put(p: V3, px: number, py: number, part: Part, twin: number) {
		this.at.push(...p);
		this.uv.push(px / sheet, py / sheet);
		this.part.push(part);
		this.twin.push(twin);
		this.line.push(1);
		return this.part.length - 1;
	}
	add(p: V3, chart: Chart, c: number, v: number, part: Part) {
		return this.put(
			p,
			chart.x + (c - chart.left) * ppm,
			chart.y + (chart.top - v) * ppm,
			part,
			-1,
		);
	}
	/** A corner of something with drawn edges; `across` and `along` run from 0 to 1. */
	strip(p: V3, on: Strip, across: number, along: number, part: Part) {
		const { x, y, wide, long } = strips[on];
		const made = this.put(p, x + across * wide, y + along * long, part, -1);
		// Its edges are drawn; a full line round it would cross what it lies on.
		this.line[made] = 0.45;
		return made;
	}
	plain(p: V3, patch: Patch, part: Part) {
		return this.put(p, ...patchAt(patch), part, -1);
	}
	/** A second corner that moves as `i` does, elsewhere in the picture, maybe a little off. */
	again(i: number, chart: Chart, c: number, v: number, p = this.point(i)) {
		return this.put(
			p,
			chart.x + (c - chart.left) * ppm,
			chart.y + (chart.top - v) * ppm,
			this.part[i]!,
			i,
		);
	}
	private turned(a: number, b: number, c: number, out: V3) {
		const e = sub(this.point(b), this.point(a));
		const f = sub(this.point(c), this.point(a));
		return (
			(e[1] * f[2] - e[2] * f[1]) * out[0] +
			(e[2] * f[0] - e[0] * f[2]) * out[1] +
			(e[0] * f[1] - e[1] * f[0]) * out[2]
		);
	}
	/**
	 * Quads between two rows of corners, turned to face away from `inside`. Where `skip` says so
	 * there is a gap.
	 */
	band(
		a: number[],
		b: number[],
		inside: V3 | ((i: number) => V3),
		skip?: (i: number) => boolean,
	) {
		const faces: [number, number, number][] = [];
		let way = 0;
		for (let i = 0; i + 1 < a.length; i++) {
			if (skip?.(i)) continue;
			const ref = typeof inside === "function" ? inside(i) : inside;
			for (const face of [
				[a[i]!, a[i + 1]!, b[i + 1]!],
				[a[i]!, b[i + 1]!, b[i]!],
			] as [number, number, number][]) {
				// Where two corners are one there is no triangle.
				if (new Set(face).size < 3) continue;
				const middle = face
					.map((v) => this.point(v))
					.reduce((s, p) => add(s, p, 1 / 3), [0, 0, 0] as V3);
				way += this.turned(...face, sub(middle, ref));
				faces.push(face);
			}
		}
		for (const [p, q, r] of faces)
			if (way >= 0) this.index.push(p, q, r);
			else this.index.push(p, r, q);
	}
	/**
	 * The edge of an opening turned inward, so that it has thickness and is drawn round. `inner`
	 * is where the turned-in corner goes, `into` the way from the edge into the cloth.
	 */
	fold(
		edge: number[],
		inner: (p: V3, i: number) => V3,
		into: (p: V3, i: number) => V3,
		skip?: (i: number) => boolean,
	) {
		const turned = edge.map((v, i) => {
			const p = this.point(v);
			const q = inner(p, i);
			this.at.push(...q);
			this.uv.push(this.uv[v * 2]!, this.uv[v * 2 + 1]!);
			this.part.push(this.part[v]!);
			this.twin.push(v);
			this.line.push(this.line[v]!);
			return this.part.length - 1;
		});
		this.band(
			edge,
			turned,
			(i) => {
				const p = this.point(edge[i]!);
				return add(p, into(p, i), 0.05);
			},
			skip,
		);
		return turned;
	}
	/** Folds a ring round `centre(p)` inward; `way` goes from the opening into the garment. */
	hemmed(
		ring: number[],
		centre: (p: V3) => V3,
		way: V3,
		deep = 0.008,
		skip?: (i: number) => boolean,
	) {
		return this.fold(
			ring,
			(p) => add(p, unit(sub(centre(p), p)), deep),
			() => way,
			skip,
		);
	}
}

export interface Weights extends Held {
	same: Uint32Array;
	/** Of the cloth they were found on: see `Cloth`. */
	twin: readonly number[];
}
/** Boxes the skin is looked up in, and the finer grid its weights are kept on. */
const cell = 0.05;
const step = 0.028;
const kept = 6;
const gridKey = (x: number, y: number, z: number) =>
	(x + 512) * 1048576 + (y + 512) * 1024 + z + 512;

/** The six nearest skin corners of a part, found through a grid of boxes. */
function finder(at: Float32Array, list: number[]) {
	const boxes = new Map<number, number[]>();
	for (const v of list) {
		const k = gridKey(
			Math.floor(at[v * 3]! / cell),
			Math.floor(at[v * 3 + 1]! / cell),
			Math.floor(at[v * 3 + 2]! / cell),
		);
		const box = boxes.get(k);
		if (box) box.push(v);
		else boxes.set(k, [v]);
	}
	const corner = new Int32Array(kept);
	const far = new Float64Array(kept);
	return (px: number, py: number, pz: number) => {
		let count = 0;
		const [x, y, z] = [px, py, pz].map((s) => Math.floor(s / cell)) as V3;
		const look = (v: number) => {
			const d =
				(at[v * 3]! - px) ** 2 +
				(at[v * 3 + 1]! - py) ** 2 +
				(at[v * 3 + 2]! - pz) ** 2;
			if (count === kept && d >= far[kept - 1]!) return;
			let i = count === kept ? kept - 1 : count++;
			for (; i > 0 && far[i - 1]! > d; i--) {
				far[i] = far[i - 1]!;
				corner[i] = corner[i - 1]!;
			}
			far[i] = d;
			corner[i] = v;
		};
		for (let ring = 1; ring < 8; ring++) {
			for (let i = -ring; i <= ring; i++)
				for (let j = -ring; j <= ring; j++) {
					// Only the faces of the cube are new after the first ring.
					const edge =
						ring === 1 || Math.abs(i) === ring || Math.abs(j) === ring;
					for (let k = -ring; k <= ring; k += edge ? 1 : 2 * ring) {
						const box = boxes.get(gridKey(x + i, y + j, z + k));
						if (box) for (const v of box) look(v);
					}
				}
			if (count === kept && far[kept - 1]! < (ring * cell) ** 2) break;
		}
		return { corner, far, count };
	};
}

/**
 * Which bones hold the space near the skin of one part: worked out at the points of a grid as they
 * are asked for, and kept, so that the next garment finds them.
 */
function field(at: Float32Array, list: number[], rig: Rig) {
	const find = finder(at, list);
	const nodes = new Map<number, { bone: Uint8Array; much: Float32Array }>();
	const sum = new Float32Array(rig.names.length);
	const node = (x: number, y: number, z: number) => {
		const key = gridKey(x, y, z);
		let own = nodes.get(key);
		if (own) return own;
		sum.fill(0);
		const { corner, far, count } = find(x * step, y * step, z * step);
		for (let n = 0; n < count; n++) {
			const u = corner[n]!;
			// Far enough from nought that the weights run softly from corner to corner.
			const near = 1 / (far[n]! + 5e-4);
			for (let k = 0; k < 4; k++)
				sum[rig.of[u * 4 + k]!]! += rig.hold[u * 4 + k]! * near;
		}
		own = { bone: new Uint8Array(kept), much: new Float32Array(kept) };
		let all = 0;
		for (let n = 0; n < kept; n++) {
			let best = 0;
			for (let j = 1; j < sum.length; j++) if (sum[j]! > sum[best]!) best = j;
			own.bone[n] = best;
			own.much[n] = sum[best]!;
			all += sum[best]!;
			sum[best] = 0;
		}
		for (let n = 0; n < kept; n++) own.much[n]! /= all || 1;
		nodes.set(key, own);
		return own;
	};
	/** Adds the weights at a place, `much` of them, into `out`. */
	return (p: V3, much: number, out: Float32Array) => {
		const [x, y, z] = [p[0] / step, p[1] / step, p[2] / step];
		const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
		const [fx, fy, fz] = [x - i, y - j, z - k];
		for (let n = 0; n < 8; n++) {
			const [a, b, c] = [n & 1, (n >> 1) & 1, (n >> 2) & 1];
			const part =
				much * (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (c ? fz : 1 - fz);
			const own = node(i + a, j + b, k + c);
			for (let m = 0; m < kept; m++) out[own.bone[m]!]! += own.much[m]! * part;
		}
	};
}

/** The same place to a hundredth of a millimetre, as one number. */
function sameAs(at: number[]) {
	const seen = new Map<number, number>();
	return Uint32Array.from({ length: at.length / 3 }, (_, v) => {
		const [x, y, z] = [0, 1, 2].map((k) => Math.round(at[v * 3 + k]! * 1e5));
		const key = ((x! + 1e5) * 3e5 + y!) * 2e5 + z! + 1e5;
		const first = seen.get(key);
		if (first !== undefined) return first;
		seen.set(key, v);
		return v;
	});
}

/** What holds cloth that hangs about the legs: how much of it no longer goes with the hips at a place, and the bones that have it. */
export function hemHolder(rig: Rig, joints: Float32Array) {
	const bone = (name: string) => rig.names.indexOf(name);
	const at = (name: string) =>
		joints.subarray(bone(name) * 3) as ArrayLike<number>;
	const [, legY, legZ] = [0, 1, 2].map((k) => at("left_leg")[k]!) as V3;
	const kneeY = at("left_knee")[1]!;
	const beside = ["left", "right"].map(
		(side) => [bone(`${side}_leg`), bone(`${side}_knee`)] as const,
	);
	const hem = hems.map(
		({ hem }) => [bone(`hem_${hem}`), bone(`hem_${hem}_low`)] as const,
	);
	return (p: V3, part: Hanging): [number, [number, number][]] => {
		const down = clamp((legY + 0.05 - p[1]) / 0.2);
		const t = down * down * (3 - 2 * down);
		const low = clamp((kneeY + 0.06 - p[1]) / 0.12);
		const fore = clamp((p[2] - legZ) / 0.09 + 0.5);
		// (Behind them more than before them, where it is drawn over the knees.)
		const lies = 0.72 - 0.37 * fore;
		const side = {
			wrap: lies * clamp((Math.abs(p[0]) - 0.02) / 0.08),
			// (All of it from the knee down: a bent one would come through what is held back from it.)
			skirt:
				(0.8 + 0.2 * clamp((kneeY + 0.2 - p[1]) / 0.15)) *
				clamp((Math.abs(p[0]) - 0.04) / 0.08),
			short: 1,
		}[part];
		// (What is between the thighs is drawn from the one to the other.)
		const left = part === "short" ? clamp(p[0] / 0.18 + 0.5) : +(p[0] > 0);
		const goes = [
			[...hem[0]!, fore * (1 - side)],
			[...hem[1]!, (1 - fore) * (1 - side)],
			[...beside[0]!, side * left],
			[...beside[1]!, side * (1 - left)],
		] as const;
		return [
			t,
			goes.flatMap(([upper, lower, much]): [number, number][] => [
				[upper, t * much * (1 - low)],
				[lower, t * much * low],
			]),
		];
	};
}

/** The weights of a garment cut on the middling body, from the skin next to each of its corners. */
export function weigher(body: Anatomy) {
	const { model, rig, groups } = body;
	const at = model.at;
	const legs = rig.names.flatMap((name, j) =>
		/_(leg|knee|foot|toe_base)$/.test(name) ? [j] : [],
	);
	const hemmed = hemHolder(rig, body.restJoints);
	const sided = (g: number) => groups.torso.filter((v) => at[v * 3]! * g > 0);
	const torso = field(at, groups.torso, rig);
	const armL = field(at, groups.armL, rig);
	const armR = field(at, groups.armR, rig);
	const legLeft = field(at, sided(1), rig);
	const legRight = field(at, sided(-1), rig);
	const sleeves = {
		armL: {
			wrist: rig.names.indexOf("left_forearm_wrist"),
			hand: rig.names.flatMap((name, j) =>
				/^left_hand(_|$)/.test(name) ? [j] : [],
			),
		},
		armR: {
			wrist: rig.names.indexOf("right_forearm_wrist"),
			hand: rig.names.flatMap((name, j) =>
				/^right_hand(_|$)/.test(name) ? [j] : [],
			),
		},
	};
	const from: Record<Part, [ReturnType<typeof field>, number][]> = {
		torso: [[torso, 1]],
		skirt: [[torso, 1]],
		wrap: [[torso, 1]],
		short: [[torso, 1]],
		neck: [[torso, 1]],
		armL: [[armL, 1]],
		armR: [[armR, 1]],
		legL: [[legLeft, 1]],
		legR: [[legRight, 1]],
		capL: [
			[torso, 0.55],
			[armL, 0.45],
		],
		capR: [
			[torso, 0.55],
			[armR, 0.45],
		],
	};
	return (cloth: Cloth): Weights => {
		const n = cloth.count;
		const of = new Uint8Array(n * 4);
		const hold = new Uint8Array(n * 4);
		const own = new Float32Array(rig.names.length);
		for (let v = 0; v < n; v++) {
			if (cloth.twin[v]! >= 0) continue;
			const p = cloth.point(v);
			own.fill(0);
			for (const [at, much] of from[cloth.part[v]!]) at(p, much, own);
			const part = cloth.part[v]!;
			if (part === "armL" || part === "armR") {
				const { wrist, hand } = sleeves[part];
				for (const j of hand) {
					own[wrist]! += own[j]!;
					own[j] = 0;
				}
			}
			if (isHanging(part)) {
				// It leaves the hips where the legs under it do.
				let held = 0;
				for (const j of legs) held += own[j]!;
				for (const j of legs) own[j] = 0;
				const [t, goes] = hemmed(p, part);
				if (held < 1)
					for (let j = 0; j < own.length; j++) own[j]! *= (1 - t) / (1 - held);
				for (const [j, much] of goes) own[j]! += much;
			}
			let sum = 0;
			for (let m = 0; m < 4; m++) {
				let best = 0;
				for (let j = 1; j < own.length; j++) if (own[j]! > own[best]!) best = j;
				of[v * 4 + m] = best;
				sum += own[best]!;
				hold[v * 4 + m] = 0;
				// Kept as a share until all four are known.
				scratch[m] = own[best]!;
				own[best] = 0;
			}
			let left = 255;
			for (let m = 3; m > 0; m--) {
				hold[v * 4 + m] = Math.round((scratch[m]! / sum) * 255);
				left -= hold[v * 4 + m]!;
			}
			hold[v * 4] = left;
		}
		copied(cloth.twin, of, hold);
		return { of, hold, twin: cloth.twin, same: sameAs(cloth.at) };
	};
}
const scratch = new Float64Array(4);

/** Lays a finished garment onto the cloud, so that what goes over it lies outside all of it. */
export function lay(cloud: Cloud, cloth: Cloth) {
	const onto = (part: Part) =>
		part === "armL" || part === "capL"
			? cloud.armL
			: part === "armR" || part === "capR"
				? cloud.armR
				: cloud.torso;
	cloth.part.forEach((part, i) => {
		if (part !== "neck") onto(part).add(...cloth.point(i));
	});
	// Corners alone leave room between them for what is under to come through.
	for (let t = 0; t < cloth.index.length; t += 3)
		for (let k = 0; k < 3; k++) {
			const [a, b] = [cloth.index[t + k]!, cloth.index[t + ((k + 1) % 3)]!];
			// Each side is shared by two triangles that run it opposite ways.
			if (a > b || cloth.part[a] === "neck") continue;
			const [from, to] = [cloth.point(a), cloth.point(b)];
			const steps = Math.floor(
				Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / 0.028,
			);
			for (let s = 1; s <= steps; s++)
				onto(cloth.part[a]!).add(...mix(from, to, s / (steps + 1)));
		}
}

/** What a finished garment is handed over as. */
export function piece(
	name: string,
	cloth: Cloth,
	art: Art,
	weights: Weights,
): Piece {
	if (weights.of.length !== cloth.count * 4)
		throw new Error(`${name} is not cut as its weights are`);
	const at = new Float32Array(cloth.at);
	const index = new Uint32Array(cloth.index);
	const { same } = weights;
	const normal = facing(at, index, same);
	// Corners at one place are lit alike.
	const lit = new Map([...cloth.lit].map(([v, way]) => [same[v]!, way]));
	if (lit.size)
		for (let v = 0; v < cloth.count; v++) {
			const [way, much] = lit.get(same[v]!) ?? [];
			if (!way || !much) continue;
			const own = normal.subarray(v * 3, v * 3 + 3);
			own.set(unit(mix([own[0]!, own[1]!, own[2]!], way, much)));
		}
	return {
		name,
		at,
		normal,
		uv: new Float32Array(cloth.uv),
		index,
		art,
		of: weights.of,
		hold: weights.hold,
		line: new Float32Array(cloth.line),
	};
}

/**
 * The weights of a form on somebody's own cloth. Which corners of a seam meet can be off by one from
 * body to body, and those that meet have to move and to face as one.
 */
export function paired(cloth: Cloth, weights: Weights): Weights {
	if (cloth.twin.every((twin, v) => twin === weights.twin[v])) return weights;
	const [of, hold] = [weights.of.slice(), weights.hold.slice()];
	copied(cloth.twin, of, hold);
	return { of, hold, twin: cloth.twin, same: sameAs(cloth.at) };
}
/** Whatever is sewn onto another corner is held as that one is. */
function copied(twins: readonly number[], of: Uint8Array, hold: Uint8Array) {
	for (const [v, twin] of twins.entries()) {
		if (twin < 0) continue;
		of.copyWithin(v * 4, twin * 4, twin * 4 + 4);
		hold.copyWithin(v * 4, twin * 4, twin * 4 + 4);
	}
}
