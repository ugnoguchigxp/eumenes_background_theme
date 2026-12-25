/**
 * A person's own head, as hair needs it: how far the skin is in each direction from the middle of the
 * skull, what of it is within the hairline, and how deep the body is where hair hangs down.
 * Metres, in the model's stance (./person.ts). Angles are in degrees: `down` from the top of the
 * head, `round` from the front toward the person's left.
 */
import { type Hairline, within } from "./hairline";
import { jawEdge, jawFront } from "./jaw";
import type { Model } from "./model";
import type { Made } from "./person";
import type { Piece } from "./piece";
import type { Rig } from "./rig";

export type P = [number, number, number];
export const add = (a: P, b: P, k = 1): P => [
	a[0] + b[0] * k,
	a[1] + b[1] * k,
	a[2] + b[2] * k,
];
export const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const unit = (a: P): P => {
	const n = Math.hypot(a[0], a[1], a[2]) || 1;
	return [a[0] / n, a[1] / n, a[2] / n];
};
export const cross = (a: P, b: P): P => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
export const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
const RAD = Math.PI / 180;
export const dirOf = (down: number, round: number): P => [
	Math.sin(down * RAD) * Math.sin(round * RAD),
	Math.cos(down * RAD),
	Math.sin(down * RAD) * Math.cos(round * RAD),
];
export const downOf = (d: P) =>
	Math.acos(Math.max(-1, Math.min(1, d[1]))) / RAD;
export const roundOf = (d: P) => Math.atan2(d[0], d[2]) / RAD;

const DOWN = 36;
const ROUND = 72;

export interface Skull {
	/** The middle of the skull. */
	c: P;
	/** How far the skin is from there. */
	radius(d: P): number;
	/** How large the head is beside the model's own: what is given in metres grows with it. */
	big: number;
	/** So far off the skin in that direction. */
	at(d: P, lift: number): P;
	/** How high the edge of the jaw lies, so far to either side of the middle. */
	jaw(x: number): number;
	/** The place on the front of the head at this width and height, so far off the skin. */
	front(x: number, y: number, lift: number): P;
	/** Millimetres within the hair (./hairline.ts); below 0 the skin is bare. */
	within(d: P, how: Hairline): number;
	/** Heights of things on the face and body. */
	brow: number;
	eye: number;
	nose: number;
	mouth: number;
	chin: number;
	crown: number;
	shoulder: number;
	chest: number;
	waist: number;
	/** How far to a side hair may fall below the shoulders: farther out are the arms. */
	broad: number;
	/** Half the head's width at the ears, their lowest and highest place, and where they are. */
	ear: { x: number; low: number; high: number; z: number };
	/** Where this place is when it has left the body and clothes: before it, or behind. */
	clear(p: P, before: boolean, gap: number): P;
	/** How deep a place lies within the head, neck or body: 0 outside. */
	sunk(p: P): number;
	/** Whether a hat sits on the head there, so that nothing may stand up from it. */
	hidden?(d: P): boolean;
	/** Where a place of the hair goes so that it stays under the hat. */
	kept?(p: P): P;
	/** The bones a corner at this height goes with: head, neck and chest. */
	held(y: number): [number, number][];
}

/** The body's depth at each width and height, before and behind. */
function depths(model: Model, rig: Rig) {
	const WIDE = 32;
	const HIGH = 56;
	const cell = 0.015;
	const arms = new Set(
		rig.names.flatMap((name, j) =>
			/_(arm|elbow|hand|forearm)/.test(name) ? [j] : [],
		),
	);
	return (made: Made, worn: Piece[], top: number) => {
		const front = new Float32Array(WIDE * HIGH).fill(-1);
		const back = new Float32Array(WIDE * HIGH).fill(1);
		const low = top - HIGH * cell;
		const take = (
			piece: { at: Float32Array },
			held: Piece | Made,
			v: number,
		) => {
			const x = piece.at[v * 3]!;
			const y = piece.at[v * 3 + 1]!;
			const i = Math.floor(x / cell + WIDE / 2);
			const j = Math.floor((y - low) / cell);
			if (i < 0 || i >= WIDE || j < 0 || j >= HIGH) return;
			let arm = 0;
			for (let k = 0; k < 4; k++)
				if (arms.has(held.of[v * 4 + k]!)) arm += held.hold[v * 4 + k]!;
			if (arm > 100) return;
			const z = piece.at[v * 3 + 2]!;
			front[j * WIDE + i] = Math.max(front[j * WIDE + i]!, z);
			back[j * WIDE + i] = Math.min(back[j * WIDE + i]!, z);
		};
		for (let v = 0; v < model.corners; v++) take(made, made, v);
		for (const piece of worn)
			for (let v = 0; v < piece.at.length / 3; v++) take(piece, piece, v);
		// Hair coming from above begins to give way before it meets a shoulder.
		for (let j = HIGH - 2; j >= 0; j--)
			for (let i = 0; i < WIDE; i++) {
				const n = j * WIDE + i;
				const up = n + WIDE;
				if (front[n]! < front[up]! - 0.02) front[n] = front[up]! - 0.02;
			}
		for (let j = 1; j < HIGH; j++)
			for (let i = 0; i < WIDE; i++) {
				const n = j * WIDE + i;
				const under = n - WIDE;
				if (front[under]! - 0.012 > front[n]!) front[n] = front[under]! - 0.012;
				if (back[under]! + 0.012 < back[n]!) back[n] = back[under]! + 0.012;
			}
		return (x: number, y: number): [number, number] | undefined => {
			const fx = x / cell + WIDE / 2 - 0.5;
			const fy = (y - low) / cell - 0.5;
			let a = -1;
			let b = 1;
			for (let dj = 0; dj < 2; dj++)
				for (let di = 0; di < 2; di++) {
					const i = Math.floor(fx) + di;
					const j = Math.floor(fy) + dj;
					if (i < 0 || i >= WIDE || j < 0 || j >= HIGH) continue;
					a = Math.max(a, front[j * WIDE + i]!);
					b = Math.min(b, back[j * WIDE + i]!);
				}
			return a > -1 ? [a, b] : undefined;
		};
	};
}

/** Bilinear over the directions of a table `width` numbers a direction. */
function looked(table: Float32Array, width: number, d: P, k: number) {
	const fd = Math.min(
		DOWN - 1.001,
		Math.max(0, downOf(d) / (180 / DOWN) - 0.5),
	);
	const fr = (roundOf(d) + 360) / (360 / ROUND);
	const i = Math.floor(fd);
	const j = Math.floor(fr);
	const u = fd - i;
	const v = fr - j;
	const at = (di: number, dj: number) =>
		table[((i + di) * ROUND + ((j + dj) % ROUND)) * width + k]!;
	return mix(mix(at(0, 0), at(0, 1), v), mix(at(1, 0), at(1, 1), v), u);
}

export function headReader(model: Model, rig: Rig) {
	const skin = [...new Set(model.parts.skin)].filter(
		(v) =>
			v < model.head &&
			model.zones[v * 3 + 1]! < 90 &&
			model.zones[v * 3 + 2]! < 128 &&
			model.at[v * 3 + 1]! > 1.45,
	);
	const deep = depths(model, rig);
	const edge = skin.filter((v) => {
		const [x, y, z] = [0, 1, 2].map((k) => model.at[v * 3 + k]! * 1000);
		const ax = Math.abs(x!);
		return Math.abs(y! - jawEdge(ax)) < 2.5 && jawFront(ax) - z! < 8;
	});
	const bone = (name: string) => rig.names.indexOf(name);
	const [head, neck, chest] = [bone("head"), bone("neck"), bone("spine_3")];

	return (made: Made, worn: Piece[]): Skull => {
		const y = (name: string) => made.at[model.marks[name]! * 3 + 1]!;
		const z = (name: string) => made.at[model.marks[name]! * 3 + 2]!;
		const c: P = [0, y("nasion") + 0.02, (z("glabella") + z("occiput")) / 2];
		const map = new Float32Array(DOWN * ROUND);
		const rest = new Float32Array(DOWN * ROUND * 3);
		for (const v of skin) {
			const p: P = [
				made.at[v * 3]! - c[0],
				made.at[v * 3 + 1]! - c[1],
				made.at[v * 3 + 2]! - c[2],
			];
			const far = Math.hypot(...p);
			const d = unit(p);
			const i = Math.min(DOWN - 1, Math.floor(downOf(d) / (180 / DOWN)));
			const j = Math.floor((roundOf(d) + 360) / (360 / ROUND)) % ROUND;
			const n = i * ROUND + j;
			if (far <= map[n]!) continue;
			map[n] = far;
			for (let k = 0; k < 3; k++) rest[n * 3 + k] = model.at[v * 3 + k]!;
		}
		fill(map, rest);
		const radius = (d: P) => looked(map, 1, d, 0);
		// By its length from brow to nape: how a face is drawn does not change that.
		const deepest = (at: ArrayLike<number>) =>
			at[model.marks.glabella! * 3 + 2]! - at[model.marks.occiput! * 3 + 2]!;
		const big = deepest(made.at) / deepest(model.at);
		const at = (d: P, lift: number) => add(c, d, radius(d) + lift * big);
		const front = (x: number, height: number, lift: number): P => {
			let far = 0.095;
			let d: P = [0, 0, 1];
			for (let turn = 0; turn < 4; turn++) {
				const dy = height - c[1];
				const dz = Math.sqrt(Math.max(1e-4, far * far - x * x - dy * dy));
				d = unit([x, dy, dz]);
				far = radius(d) + lift * big;
			}
			return add(c, d, far);
		};
		const ear = {
			x: Math.abs(made.at[model.marks.ear_l! * 3]!),
			low: y("earbot_l"),
			high: y("eartop_l"),
			z: z("earroot_l"),
		};
		const jaw = (x: number) => {
			let [sum, many] = [0, 0];
			for (const v of edge) {
				const far = (Math.abs(made.at[v * 3]! - c[0]) - Math.abs(x)) / 0.004;
				const near = Math.exp(-far * far);
				sum += near * made.at[v * 3 + 1]!;
				many += near;
			}
			// Beyond its last corner it goes on up to the ear.
			return many > 0.02 ? sum / many : y("chin") + 0.9 * (Math.abs(x) - 0.02);
		};
		const joint = (name: string) => made.joints[bone(name) * 3 + 1]!;
		const body = deep(made, worn, c[1]);
		const clear = (p: P, before: boolean, gap: number): P => {
			const depth = body(p[0], p[1]);
			if (!depth || p[1] > c[1] - 0.04) return p;
			const [a, b] = depth;
			if (before) return p[2] < a + gap ? [p[0], p[1], a + gap] : p;
			return p[2] > b - gap ? [p[0], p[1], b - gap] : p;
		};
		const sunk = (p: P) => {
			// Down to the ears' lobes it is the skull; lower, the neck and body.
			if (p[1] > c[1] - 0.07) {
				const rel = sub(p, c);
				return Math.max(0, radius(unit(rel)) - Math.hypot(...rel));
			}
			const depth = body(p[0], p[1]);
			return depth
				? Math.max(0, Math.min(depth[0] - p[2], p[2] - depth[1]))
				: 0;
		};
		const [top, throat] = [y("chin") + 0.02, joint("neck")];
		const low = joint("spine_3") + 0.04;
		const held = (height: number): [number, number][] => {
			if (height >= top) return [[head, 1]];
			if (height >= throat - 0.02) {
				const t = smooth(throat - 0.02, top, height);
				return [
					[head, t],
					[neck, 1 - t],
				];
			}
			const t = smooth(low, throat - 0.02, height);
			return [
				[neck, t],
				[chest, 1 - t],
			];
		};
		return {
			c,
			radius,
			big,
			at,
			jaw,
			front,
			within: (d, how) =>
				within(
					looked(rest, 3, d, 0) * 1000,
					looked(rest, 3, d, 1) * 1000,
					looked(rest, 3, d, 2) * 1000,
					how,
				),
			brow: y("browmid_l"),
			eye: made.eyes[1],
			nose: y("subnasale"),
			mouth: y("lip2"),
			chin: y("chin"),
			crown: y("crown"),
			shoulder: joint("left_arm") + 0.035,
			chest: joint("spine_3"),
			waist: joint("spine_1"),
			broad: made.joints[bone("left_arm") * 3]! - 0.025,
			ear,
			clear,
			sunk,
			held,
		};
	};
}

/**
 * How many of a piece's corners that are drawn lie deeper in the head, neck or body than `deeper`
 * metres: hair that would not be seen, or would come out through the skin. For tests.
 */
export function buried(skull: Skull, piece: Piece, deeper = 0.012) {
	let count = 0;
	for (const v of new Set(piece.index))
		if (
			skull.sunk([
				piece.at[v * 3]!,
				piece.at[v * 3 + 1]!,
				piece.at[v * 3 + 2]!,
			]) > deeper
		)
			count++;
	return count;
}

/** Directions that no corner fell in take after their neighbours; then the whole is eased once. */
function fill(map: Float32Array, rest: Float32Array) {
	const near = (i: number, j: number) =>
		[
			[i - 1, j],
			[i + 1, j],
			[i, (j + ROUND - 1) % ROUND],
			[i, (j + 1) % ROUND],
		].flatMap(([a, b]) => (a! < 0 || a! >= DOWN ? [] : [a! * ROUND + b!]));
	for (let empty = 1, turn = 0; empty && turn < 40; turn++) {
		empty = 0;
		const before = map.slice();
		for (let i = 0; i < DOWN; i++)
			for (let j = 0; j < ROUND; j++) {
				const n = i * ROUND + j;
				if (before[n]) continue;
				const own = near(i, j).filter((m) => before[m]);
				if (!own.length) {
					empty++;
					continue;
				}
				map[n] = own.reduce((s, m) => s + before[m]!, 0) / own.length;
				for (let k = 0; k < 3; k++)
					rest[n * 3 + k] =
						own.reduce((s, m) => s + rest[m * 3 + k]!, 0) / own.length;
			}
	}
	const before = map.slice();
	for (let i = 0; i < DOWN; i++)
		for (let j = 0; j < ROUND; j++) {
			const own = near(i, j);
			const mean = own.reduce((s, m) => s + before[m]!, 0) / own.length;
			const n = i * ROUND + j;
			map[n] = Math.max(before[n]!, (before[n]! + mean) / 2);
		}
}
