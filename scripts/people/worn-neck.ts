/**
 * A broad collar that is flat as long as somebody holds it, as it lies on whoever has it on: its front on their breast or
 * on their clothes, and its two arms over their shoulders and round behind their neck.
 */
import { Matrix4, Vector3 } from "three";
import { necks } from "./extras-neck";
import { lerp, smooth } from "./extras-mesh";
import type { Dressed } from "./dress";
import type { Model } from "./model";
import type { Held } from "./piece";
import type { Rig } from "./rig";

/** Metres over the joint at the neck's foot at which the middle of the ring is, and off what it lies on. */
const HIGH = 0.048;
const OFF = 0.004;
/** The middle of an arm of it, from where it leaves the breast to its end, as it is flat: metres aside and up. */
const ARM = [
	[0.112, -0.03],
	[0.112, 0.02],
	[0.108, 0.05],
	[0.1, 0.08],
	[0.089, 0.1],
	[0.079, 0.12],
	[0.07, 0.143],
	[0.067, 0.168],
] as const;
/** Metres along that by which it has quite come from the breast onto the shoulder. */
const LEAVES = 0.085;
/** Radians round the neck from its front to where an arm begins, were it there, and to where it ends. */
const [BEGINS, ENDS] = [1.0, 3.08];
/** Metres from the neck to the middle of an arm. */
const FREE = 0.022;
/** Metres to either side at which an arm would be in its way. */
const BROAD = 0.155;
/** As thick as a neck is at the most, clothes and all: what is further out there is a shoulder. */
const NECK = 0.085;

export type Laid = Held & {
	/** Where every corner is on them, in the shape's own stance. */
	at: Float32Array;
	/** The bone that it goes with as it comes out of hands, flat, and where its middle is then. */
	comes: { bone: string; at: Matrix4 };
};

const steps = ARM.slice(1).map(([x, y], i) => {
	const [a, b] = ARM[i]!;
	return { a, b, x: x - a, y: y - b, long: Math.hypot(x - a, y - b) };
});
const LONG = steps.reduce((sum, { long }) => sum + long, 0);
/** How far along an arm a flat corner is, and how far outside its middle. */
function along(x: number, y: number) {
	let [best, far, aside, before] = [Infinity, 0, 0, 0];
	for (const it of steps) {
		const [px, py] = [Math.abs(x) - it.a, y - it.b];
		const t = Math.min(1, Math.max(0, (px * it.x + py * it.y) / it.long ** 2));
		const off = Math.hypot(px - t * it.x, py - t * it.y);
		if (off < best)
			[best, far, aside] = [
				off,
				before + t * it.long,
				(px * it.y - py * it.x) / it.long,
			];
		before += it.long;
	}
	return { far, aside };
}

/** What of them is about their shoulders: where a line through a place comes out of all of it. */
function outermost(
	{ made, clothes, skin }: Dressed,
	{ head }: Model,
	neck: Vector3,
) {
	const all: number[] = [];
	const sheets = [
		{ at: made.at, index: skin as ArrayLike<number>, from: head },
		...clothes.map(({ at, index }) => ({ at, index, from: 0 })),
	];
	for (const { at, index, from } of sheets)
		for (let i = 0; i < index.length; i += 3) {
			const three = [index[i]!, index[i + 1]!, index[i + 2]!];
			if (three.some((v) => v < from)) continue;
			const near = three.some(
				(v) =>
					Math.abs(at[v * 3]!) < 0.2 &&
					Math.abs(at[v * 3 + 1]! - neck.y) < 0.14 &&
					Math.abs(at[v * 3 + 2]! - neck.z) < 0.2,
			);
			if (!near) continue;
			const [a, b, c] = three.map((v) => v * 3) as [number, number, number];
			for (const k of [0, 1, 2]) all.push(at[a + k]!);
			for (const k of [0, 1, 2]) all.push(at[b + k]! - at[a + k]!);
			for (const k of [0, 1, 2]) all.push(at[c + k]! - at[a + k]!);
		}
	const faces = Float64Array.from(all);
	/** Metres from the place, that way; nothing if it meets none of it near there. */
	return (place: Vector3, way: Vector3) => {
		let far = -Infinity;
		const { x, y, z } = way;
		for (let i = 0; i < faces.length; i += 9) {
			const [ux, uy, uz] = [faces[i + 3]!, faces[i + 4]!, faces[i + 5]!];
			const [vx, vy, vz] = [faces[i + 6]!, faces[i + 7]!, faces[i + 8]!];
			const [px, py, pz] = [y * vz - z * vy, z * vx - x * vz, x * vy - y * vx];
			const den = ux * px + uy * py + uz * pz;
			if (Math.abs(den) < 1e-12) continue;
			const [tx, ty, tz] = [
				place.x - faces[i]!,
				place.y - faces[i + 1]!,
				place.z - faces[i + 2]!,
			];
			const u = (tx * px + ty * py + tz * pz) / den;
			if (u < -0.001 || u > 1.001) continue;
			const [qx, qy, qz] = [
				ty * uz - tz * uy,
				tz * ux - tx * uz,
				tx * uy - ty * ux,
			];
			const v = (x * qx + y * qy + z * qz) / den;
			if (v < -0.001 || u + v > 1.001) continue;
			const t = (vx * qx + vy * qy + vz * qz) / den;
			if (t > far && t < 0.2) far = t;
		}
		return far > -0.08 ? far : undefined;
	};
}

/** Metres between the places of the flat thing at which it is looked for what is under it, and how many there are. */
const CELL = 0.01;
const [COLUMNS, ROWS] = [35, 37];
/**
 * How far out from its places something is to be that lies on what is `under` it there and is stiff: over a hollow, and
 * not down into it. Only what is near its corners counts.
 */
function bridged(
	under: (x: number, y: number) => number | undefined,
	flat: Float32Array,
) {
	type Grid = Float32Array;
	const within = (n: number, many: number) =>
		Math.min(many - 1, Math.max(0, n));
	const column = (x: number) => x / CELL + (COLUMNS - 1) / 2;
	const row = (y: number) => y / CELL + (ROWS - 1) / 2;
	const near = new Uint8Array(COLUMNS * ROWS);
	for (let v = 0; v < flat.length; v += 3) {
		const [i, j] = [
			Math.floor(column(flat[v]!)),
			Math.floor(row(flat[v + 1]!)),
		];
		for (const a of [0, 1])
			for (const b of [0, 1])
				near[within(j + b, ROWS) * COLUMNS + within(i + a, COLUMNS)] = 1;
	}
	const made = (of: (i: number, j: number) => number | undefined): Grid =>
		Float32Array.from(near, (it, k) =>
			it ? (of(k % COLUMNS, Math.floor(k / COLUMNS)) ?? NaN) : NaN,
		);
	const about = (of: Grid, far: number, i: number, j: number) => {
		const all: number[] = [];
		for (let a = -far; a <= far; a++)
			for (let b = -far; b <= far; b++) {
				if (i + a < 0 || i + a >= COLUMNS || j + b < 0 || j + b >= ROWS)
					continue;
				const it = of[(j + b) * COLUMNS + i + a]!;
				if (!Number.isNaN(it)) all.push(it);
			}
		return all;
	};
	const even = (of: Grid, far: number) =>
		made((i, j) => {
			const all = about(of, far, i, j);
			return all.length
				? all.reduce((sum, it) => sum + it, 0) / all.length
				: undefined;
		});
	const is = made((i, j) =>
		under((i - (COLUMNS - 1) / 2) * CELL, (j - (ROWS - 1) / 2) * CELL),
	);
	/** Over whatever is so many places wide. */
	const over = (wide: number) => {
		// (How it leans as a whole is left out of it: or it would stand off wherever a breast is steep.)
		const leans = even(is, wide + 1);
		const off = is.map((it, k) => it - leans[k]!);
		const least = made((i, j) => {
			const all = about(off, wide, i, j);
			return all.length ? Math.max(...all) : undefined;
		});
		const rest = even(least, wide);
		return leans.map((it, k) => it + rest[k]!);
	};
	const [stiff, loose] = [over(2), over(1)];
	/** `bends`: how far it goes with what is under it there. */
	return (x: number, y: number, bends: number) => {
		const [a, b] = [column(x), row(y)];
		const [i, j] = [Math.floor(a), Math.floor(b)];
		const at = (m: number, n: number) => {
			const k = within(n, ROWS) * COLUMNS + within(m, COLUMNS);
			return lerp(stiff[k]!, loose[k]!, bends);
		};
		return lerp(
			lerp(at(i, j), at(i + 1, j), a - i),
			lerp(at(i, j + 1), at(i + 1, j + 1), a - i),
			b - j,
		);
	};
}

export function collars(model: Model, rig: Rig) {
	const neckline = necks(model, rig);
	/** `flat`: its corners from its middle, x to the left of whoever has it on, y up and z forward. */
	return (
		dressed: Dressed,
		flat: Float32Array,
		all: readonly Float32Array[] = [flat],
	): Laid => {
		const { made, clothes } = dressed;
		const { neck, axis, front, round, bind } = neckline(made, clothes);
		let minX = Infinity;
		let maxX = -Infinity;
		let minY = Infinity;
		let maxY = -Infinity;
		for (const part of all)
			for (let i = 0; i < part.length; i += 3) {
				minX = Math.min(minX, part[i]!);
				maxX = Math.max(maxX, part[i]!);
				minY = Math.min(minY, part[i + 1]!);
				maxY = Math.max(maxY, part[i + 1]!);
			}
		// Parametric necklaces (src/things/necklace.ts) are narrower than the wide modelled collar.
		if (maxX - minX <= 0.21) {
			const spanY = Math.max(0.08, maxY - minY);
			const maxHalfX = Math.max(0.04, Math.abs(minX), Math.abs(maxX));
			const high = neck.y + 0.052;
			const backY = neck.y + 0.07;
			const low = neck.y + 0.014 - Math.min(0.16, spanY * 0.65);
			const uSplit = 0.68;
			const off = 0.0055;
			const sideInfo = (side: -1 | 1) => {
				const rawSide = Math.min(
					0.068,
					Math.max(0.052, round((side * Math.PI) / 2, neck.y + 0.075)),
				);
				const sideR = rawSide + off;
				const wxSplit = side * sideR;
				const frontSplit =
					Math.max(front(wxSplit, high), front(wxSplit - side * 0.005, high)) +
					off;
				const dzSplit = Math.max(0.004, frontSplit - axis);
				return {
					sideR,
					angle0: Math.atan2(sideR, dzSplit),
					r0: Math.hypot(sideR, dzSplit),
				};
			};
			const sides = [sideInfo(-1), sideInfo(1)] as const;
			const many = flat.length / 3;
			const at = new Float32Array(flat.length);
			const of = new Uint8Array(many * 4);
			const hold = new Uint8Array(many * 4);
			const place = new Vector3();
			for (let v = 0; v < many; v++) {
				const x = flat[v * 3]!;
				const y = flat[v * 3 + 1]!;
				const z = flat[v * 3 + 2]!;
				const u = Math.min(1, Math.max(0, (y - minY) / spanY));
				const side = x < 0 ? -1 : 1;
				const { sideR, angle0, r0 } = sides[side < 0 ? 0 : 1];
				let wx: number;
				let wy: number;
				let wz: number;
				if (u <= uSplit) {
					const t = u / uSplit;
					wy = lerp(low, high, t ** 0.92);
					const xScale = lerp(1.0, sideR / maxHalfX, smooth(0.15, 1.0, t));
					wx = x * xScale;
					const frontMax = Math.max(
						front(wx, wy),
						front(wx - side * 0.005, wy),
						front(wx, wy - 0.005),
					);
					wz = frontMax + off + z;
				} else {
					const b = (u - uSplit) / (1 - uSplit);
					const angle = side * lerp(angle0, Math.PI, b);
					wy = lerp(high, backY, smooth(0, 1, b));
					const backR = Math.min(0.072, round(angle, wy)) + off;
					const r = lerp(r0, backR, smooth(0, 0.4, b)) + z * 0.35;
					wx = Math.sin(angle) * r;
					wz = axis + Math.cos(angle) * r;
				}
				place.set(wx, wy, wz);
				place.toArray(at, v * 3);
				const bound = bind(place);
				const held = bound.map(([, much]) => Math.round(much * 255));
				held[0]! += 255 - held.reduce((sum, it) => sum + it, 0);
				for (const [k, [bone]] of bound.entries()) {
					of[v * 4 + k] = bone;
					hold[v * 4 + k] = held[k]!;
				}
			}
			return {
				at,
				of,
				hold,
				comes: { bone: "spine_3", at: nearest(flat, at) },
			};
		}
		const out = outermost(dressed, model, neck);
		/** In them, behind where a flat place comes to lie: from there it is out to it that way. */
		function behind(x: number, y: number) {
			const place = new Vector3(
				Math.min(BROAD, Math.max(-BROAD, x)),
				neck.y + HIGH + 0.92 * y,
				neck.z,
			);
			const way = new Vector3(0, 0, 1);
			const { far, aside } = along(x, y);
			const goes = y > ARM[0][1] ? smooth(0, LEAVES, far) : 0;
			if (goes > 0) {
				// Round the neck, as far off it as an arm has room, and out onto what is under it there.
				const angle = lerp(BEGINS, ENDS, far / LONG);
				const [sin, cos] = [Math.sign(x) * Math.sin(angle), Math.cos(angle)];
				const near = Math.min(NECK, round(Math.sign(x) * angle, neck.y + 0.03));
				const off = near + FREE + aside;
				place.lerp(
					new Vector3(sin * off, neck.y - 0.02, axis + cos * off),
					goes,
				);
				way.lerp(new Vector3(sin * 0.45, 0.9, cos * 0.45), goes).normalize();
			}
			return { place, way, goes };
		}
		const stands = bridged((x, y) => {
			const { place, way, goes } = behind(x, y);
			return goes > 0 ? out(place, way) : front(place.x, place.y) - neck.z;
		}, flat);
		const many = flat.length / 3;
		const at = new Float32Array(flat.length);
		const [of, hold] = [new Uint8Array(many * 4), new Uint8Array(many * 4)];
		for (let v = 0; v < many; v++) {
			const [x, y, z] = [flat[v * 3]!, flat[v * 3 + 1]!, flat[v * 3 + 2]!];
			const { place, way, goes } = behind(x, y);
			const off = stands(x, y, goes) + OFF + 0.8 * Math.max(0, z);
			place.addScaledVector(way, off);
			place.toArray(at, v * 3);
			const held = bind(place).map(([, much]) => Math.round(much * 255));
			held[0]! += 255 - held.reduce((sum, it) => sum + it, 0);
			for (const [k, [bone]] of bind(place).entries()) {
				of[v * 4 + k] = bone;
				hold[v * 4 + k] = held[k]!;
			}
		}
		return { at, of, hold, comes: { bone: "spine_3", at: nearest(flat, at) } };
	};
}

/** The place for it, still flat and only tipped back, from which its corners have the least far to go. */
function nearest(flat: Float32Array, at: Float32Array) {
	const many = flat.length / 3;
	const middle = (all: Float32Array, k: number) => {
		let sum = 0;
		for (let i = k; i < all.length; i += 3) sum += all[i]!;
		return sum / many;
	};
	const [y, z, b, c] = [
		middle(flat, 1),
		middle(flat, 2),
		middle(at, 1),
		middle(at, 2),
	];
	let [sin, cos] = [0, 0];
	for (let i = 0; i < flat.length; i += 3) {
		const [py, pz] = [flat[i + 1]! - y, flat[i + 2]! - z];
		const [qy, qz] = [at[i + 1]! - b, at[i + 2]! - c];
		sin += py * qz - pz * qy;
		cos += py * qy + pz * qz;
	}
	const turn = Math.atan2(sin, cos);
	const own = new Matrix4().makeRotationX(turn);
	const off = new Vector3(0, y, z).applyMatrix4(own);
	return own.setPosition(0, b - off.y, c - off.z);
}
