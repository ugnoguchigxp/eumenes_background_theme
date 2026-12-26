/**
 * A train from a few values: one shape, whose section is carried along its length and drawn in at a nose, or,
 * for steam, a boiler on drivers with a cab and a tender. Metres, +y up, its front at +z, y = 0 at the rail.
 * Numbers alone. `extra.part` says what each corner belongs to (see `trainParts`).
 */
import { counted, seeded, within } from "../limits";
import type { Mesh } from "../mesh";
import { clamp, cross, gently, length, sub, unit, type V } from "../vector";
import type { TrainKind } from "./kinds";

export {
	type TrainKind,
	type TrainName,
	trainKinds,
	trainNames,
	trainParts,
} from "./kinds";

const PART = { body: 0, glass: 1, frame: 2, accent: 3, gear: 4 } as const;

/** Corners, flat-shaded on purpose: a trial shape that Blender and three.js read the same. */
class Making {
	position: number[] = [];
	normal: number[] = [];
	index: number[] = [];
	part: number[] = [];
	tri(a: V, b: V, c: V, part: number) {
		const n = unit(cross(sub(b, a), sub(c, a)));
		if (!(length(n) > 0)) return;
		for (const p of [a, b, c]) {
			this.position.push(...p);
			this.normal.push(...n);
			this.part.push(part);
		}
		const first = this.position.length / 3 - 3;
		this.index.push(first, first + 1, first + 2);
	}
	quad(a: V, b: V, c: V, d: V, part: number) {
		this.tri(a, b, c, part);
		this.tri(a, c, d, part);
	}
	box(at: V, size: V, part: number) {
		const [x, y, z] = at;
		const [w, h, d] = [size[0] / 2, size[1] / 2, size[2] / 2];
		const c: V[] = [
			[x - w, y - h, z - d],
			[x + w, y - h, z - d],
			[x + w, y - h, z + d],
			[x - w, y - h, z + d],
			[x - w, y + h, z - d],
			[x + w, y + h, z - d],
			[x + w, y + h, z + d],
			[x - w, y + h, z + d],
		];
		for (const [a, b, e, f] of [
			[0, 1, 2, 3],
			[5, 4, 7, 6],
			[3, 2, 6, 7],
			[1, 0, 4, 5],
			[1, 5, 6, 2],
			[4, 0, 3, 7],
		] as const)
			this.quad(c[a]!, c[b]!, c[e]!, c[f]!, part);
	}
	/** A round bar along an axis ("x", "y" or "z"), capped at both ends. */
	bar(
		axis: "x" | "y" | "z",
		at: V,
		radius: number,
		long: number,
		part: number,
		sides = 14,
	) {
		const ring = (end: number): V[] =>
			Array.from({ length: sides }, (_, k) => {
				const t = (k / sides) * Math.PI * 2;
				const [c, s] = [Math.cos(t) * radius, Math.sin(t) * radius];
				return axis === "z"
					? [at[0] + c, at[1] + s, end]
					: axis === "y"
						? [at[0] + c, end, at[2] + s]
						: [end, at[1] + c, at[2] + s];
			});
		const [a, b] = [
			at[axis === "z" ? 2 : axis === "y" ? 1 : 0] - long / 2,
			at[axis === "z" ? 2 : axis === "y" ? 1 : 0] + long / 2,
		];
		const [lo, hi] = [ring(a), ring(b)];
		for (let k = 0; k < sides; k++) {
			const j = (k + 1) % sides;
			this.quad(lo[k]!, lo[j]!, hi[j]!, hi[k]!, part);
			this.tri(at, lo[j]!, lo[k]!, part);
			this.tri(at, hi[k]!, hi[j]!, part);
		}
	}
	mesh(): Mesh {
		return {
			position: Float32Array.from(this.position),
			normal: Float32Array.from(this.normal),
			index: Uint32Array.from(this.index),
			extra: { part: { size: 1, data: Float32Array.from(this.part) } },
		};
	}
}

/** One ring of a body's section: from its floor down a little for a skirt, up its side and over its roof. */
function ring(
	kind: TrainKind,
	wideScale: number,
	highScale: number,
	z: number,
): V[] {
	const half = (kind.wide / 2) * wideScale;
	const [low, top] = [
		kind.floor - 0.38,
		kind.floor + (kind.high - kind.floor) * highScale,
	];
	const [cy, ry] = [(low + top) / 2, (top - low) / 2];
	const e = 2 / kind.boxiness;
	return Array.from({ length: 28 }, (_, k) => {
		const t = (k / 28) * Math.PI * 2;
		const [c, s] = [Math.cos(t), Math.sin(t)];
		const shaped = (v: number) => Math.sign(v) * Math.abs(v) ** e;
		return [half * shaped(c), cy + ry * shaped(s), z] as V;
	});
}
const noseScale = (kind: TrainKind, t: number) => ({
	wide: kind.tipWide + (1 - kind.tipWide) * (1 - gently(t)) ** 0.7,
	high: kind.tipHigh + (1 - kind.tipHigh) * (1 - gently(t)),
});
/** Its lengthwise stations, rear to front: straight, then the nose in five steps. */
function stations(kind: TrainKind) {
	const [rear, front] = [-kind.long / 2, kind.long / 2];
	const noseFrom = front - kind.nose;
	const out: { z: number; wide: number; high: number }[] = [
		{ z: rear, wide: 1, high: 1 },
		{ z: noseFrom, wide: 1, high: 1 },
	];
	for (let k = 1; k <= 9; k++)
		out.push({ z: noseFrom + (kind.nose * k) / 9, ...noseScale(kind, k / 9) });
	return out;
}
function shell(out: Making, kind: TrainKind, from: number, to: number) {
	const rows = stations(kind)
		.filter(({ z }) => z >= from && z <= to)
		.map(({ z, wide, high }) => ring(kind, wide, high, z));
	for (let i = 1; i < rows.length; i++)
		for (let k = 0; k < 28; k++)
			out.quad(
				rows[i - 1]![k]!,
				rows[i - 1]![(k + 1) % 28]!,
				rows[i]![(k + 1) % 28]!,
				rows[i]![k]!,
				PART.body,
			);
	for (const [row, flip] of [
		[rows[0]!, false],
		[rows.at(-1)!, true],
	] as const)
		for (let k = 2; k < 28; k++) {
			const [a, b, c] = [row[0]!, row[k - 1]!, row[k]!] as [V, V, V];
			if (flip) out.tri(a, b, c, PART.body);
			else out.tri(a, c, b, PART.body);
		}
}
/** A strip a little off one side: a window band, a stripe, or a door, following the nose. */
function strip(
	out: Making,
	kind: TrainKind,
	side: 1 | -1,
	y0: number,
	y1: number,
	part: number,
	z0?: number,
	z1?: number,
	outset = 0.02,
) {
	const scaleAt = (z: number) => {
		const noseFrom = kind.long / 2 - kind.nose;
		return z <= noseFrom || kind.nose === 0
			? { wide: 1, high: 1 }
			: noseScale(kind, clamp((z - noseFrom) / kind.nose));
	};
	const zs = [
		...stations(kind)
			.map(({ z }) => z)
			.filter(
				(z) => (z0 === undefined || z >= z0) && (z1 === undefined || z <= z1),
			),
		...(z0 === undefined ? [] : [z0]),
		...(z1 === undefined ? [] : [z1]),
	].sort((a, b) => a - b);
	const rows = zs
		.filter((z) => wideAt(kind, z) > 0.55)
		.map((z) => {
			const { wide, high } = scaleAt(z);
			const x = side * ((kind.wide / 2) * wide + outset);
			const at = (y: number) => kind.floor + (y - kind.floor) * high;
			return [[x, at(y0), z] as V, [x, at(y1), z] as V] as const;
		});
	for (let i = 1; i < rows.length; i++) {
		const [a, b] = [rows[i - 1]!, rows[i]!];
		if (side > 0) out.quad(a[0], a[1], b[1], b[0], part);
		else out.quad(b[0], b[1], a[1], a[0], part);
	}
}
const wideAt = (kind: TrainKind, z: number) => {
	const noseFrom = kind.long / 2 - kind.nose;
	return z <= noseFrom || kind.nose === 0
		? 1
		: noseScale(kind, clamp((z - noseFrom) / kind.nose)).wide;
};
function wheels(
	out: Making,
	kind: TrainKind,
	at: readonly number[],
	radius: number,
	part: number = PART.frame,
) {
	for (const z of at) {
		out.box(
			[0, radius * 0.9, z],
			[kind.wide * 0.62, radius * 1.1, radius * 2.6],
			PART.frame,
		);
		for (const side of [-1, 1])
			out.bar(
				"x",
				[side * kind.wide * 0.31, radius, z],
				radius,
				0.18,
				part,
				16,
			);
	}
}
function pantographs(out: Making, kind: TrainKind) {
	for (let k = 0; k < kind.pantographs; k++) {
		const z = -kind.long * 0.22 + k * kind.long * 0.3;
		out.box([0, kind.high + 0.02, z], [0.5, 0.06, 1.6], PART.frame);
		for (const side of [-1, 1]) {
			out.box(
				[side * 0.28, kind.high + 0.28, z],
				[0.06, 0.55, 0.06],
				PART.frame,
			);
			out.box([side * 0.14, kind.high + 0.5, z], [0.06, 0.5, 0.06], PART.frame);
		}
		out.box([0, kind.high + 0.62, z], [1.6, 0.05, 0.3], PART.frame);
	}
}
function electric(out: Making, kind: TrainKind) {
	shell(out, kind, -kind.long / 2, kind.long / 2);
	out.box(
		[0, kind.floor - 0.45, 0],
		[kind.wide * 0.8, 0.35, kind.long * 0.86],
		PART.frame,
	);
	// What the eye catches first outside: covers over the bogies on a long nose, a skirt at a flat
	// front, and lights at the very front (references checked 2026-12-26).
	if (kind.nose > 5)
		for (const side of [-1, 1])
			out.box(
				[side * (kind.wide / 2 - 0.12), 0.52, -kind.long * 0.04],
				[0.1, 0.62, kind.long * 0.74],
				PART.body,
			);
	if (kind.nose <= 1)
		out.box(
			[0, 0.48, kind.long / 2 - 0.55],
			[kind.wide * 0.78, 0.55, 0.9],
			PART.frame,
		);
	{
		const t = kind.nose > 1 ? 0.86 : 1;
		const { wide, high } =
			kind.nose > 1 ? noseScale(kind, t) : { wide: 1, high: 1 };
		const z =
			kind.nose > 1
				? kind.long / 2 - kind.nose + kind.nose * t + 0.04
				: kind.long / 2 + 0.04;
		const y = kind.floor + (kind.high - kind.floor) * high * 0.52;
		for (const side of [-1, 1])
			out.box(
				[side * (kind.wide / 2) * wide * 0.55, y, z],
				[0.34, 0.13, 0.06],
				PART.glass,
			);
	}
	// The glass at its front: on its flat face, or laid over the nose's upper arc so it is not buried in it.
	if (kind.nose > 1) {
		const rows = [0.45, 0.7].map((t) => {
			const { wide, high } = noseScale(kind, t);
			const z = kind.long / 2 - kind.nose + kind.nose * t;
			const cy =
				kind.floor - 0.38 + ((kind.high - kind.floor) * high + 0.38) / 2;
			return ring(kind, wide, high, z).map(([x, y, zz]): V => [
				x * 1.04,
				cy + (y - cy) * 1.04,
				zz + 0.02,
			]);
		});
		for (let k = 4; k < 10; k++)
			out.quad(
				rows[0]![k]!,
				rows[0]![k + 1]!,
				rows[1]![k + 1]!,
				rows[1]![k]!,
				PART.glass,
			);
	} else {
		const [top, half] = [kind.high, kind.wide * 0.26];
		const z = kind.long / 2 + 0.02;
		out.quad(
			[-half, top - 0.95, z],
			[half, top - 0.95, z],
			[half, top - 0.3, z],
			[-half, top - 0.3, z],
			PART.glass,
		);
	}
	for (const side of [-1, 1] as const) {
		strip(out, kind, side, kind.high - 1.15, kind.high - 0.45, PART.glass);
		// Pillars over the band, so it reads as windows and not as one long slot.
		for (
			let z = -kind.long * 0.42;
			z < kind.long / 2 - kind.nose * 0.8;
			z += 1.75
		)
			strip(
				out,
				kind,
				side,
				kind.high - 1.15,
				kind.high - 0.45,
				PART.body,
				z,
				z + 0.09,
				0.032,
			);
		strip(out, kind, side, kind.floor + 0.25, kind.floor + 0.55, PART.accent);
		for (let d = 0; d < kind.doors; d++) {
			const z =
				-kind.long * 0.36 +
				kind.long * 0.62 * (kind.doors === 1 ? 0.5 : d / (kind.doors - 1 || 1));
			// (A door is a strip on the side, not a slab: a slab's corners leave the shoulder.)
			strip(
				out,
				kind,
				side,
				kind.floor + 0.18,
				kind.high - 0.62,
				PART.accent,
				z - 0.65,
				z + 0.65,
			);
		}
	}
	wheels(
		out,
		kind,
		[-kind.long / 2 + 2.6, kind.long / 2 - Math.max(2.6, kind.nose * 0.45)],
		0.43,
	);
	pantographs(out, kind);
}
function steam(out: Making, kind: TrainKind) {
	const front = kind.long / 2;
	const tenderRear = -kind.long / 2;
	const cabRear = front - kind.long * 0.62;
	const driverR = kind.driver / 2;
	const boilerY = driverR + kind.boiler / 2 - 0.18;
	// The boiler and its front, on a running board; a chimney and domes over it.
	out.bar(
		"z",
		[0, boilerY, front - kind.long * 0.31],
		kind.boiler / 2,
		kind.long * 0.58,
		PART.body,
		22,
	);
	out.bar(
		"z",
		[0, boilerY, front - 0.25],
		kind.boiler / 2 + 0.05,
		0.5,
		PART.frame,
		22,
	);
	out.box(
		[0, driverR + 0.55, front - kind.long * 0.33],
		[kind.wide * 0.86, 0.18, kind.long * 0.62],
		PART.frame,
	);
	out.bar(
		"y",
		[0, boilerY + kind.boiler / 2 + 0.32, front - 0.8],
		0.16,
		0.65,
		PART.gear,
		12,
	);
	out.bar(
		"y",
		[0, boilerY + kind.boiler / 2 + 0.2, front - 2.2],
		0.3,
		0.4,
		PART.gear,
		14,
	);
	out.bar(
		"y",
		[0, boilerY + kind.boiler / 2 + 0.16, front - 3.4],
		0.24,
		0.32,
		PART.gear,
		14,
	);
	// A handrail along the boiler and a beam at its front: what a steam front is read by.
	for (const side of [-1, 1])
		out.bar(
			"z",
			[
				side * (kind.boiler / 2 + 0.04),
				boilerY + 0.18,
				front - kind.long * 0.31,
			],
			0.022,
			kind.long * 0.52,
			PART.gear,
			8,
		);
	out.box([0, 0.55, front - 0.05], [kind.wide * 0.72, 0.28, 0.12], PART.accent);
	out.box([0, 0.5, front - 1.5], [kind.wide * 0.58, 0.34, 2.4], PART.frame);
	// The cab: a boxy shell with glass at its front, and a roof a little wider than it.
	const cab = {
		...kind,
		long: kind.long * 0.2,
		nose: 0,
		tipWide: 1,
		tipHigh: 1,
	};
	const cabRows = [cabRear - kind.long * 0.2, cabRear].map((z) =>
		ring({ ...cab, wide: kind.wide * 0.94 }, 1, 1, z),
	);
	for (let k = 0; k < 28; k++)
		out.quad(
			cabRows[0]![k]!,
			cabRows[0]![(k + 1) % 28]!,
			cabRows[1]![(k + 1) % 28]!,
			cabRows[1]![k]!,
			PART.body,
		);
	out.box(
		[0, kind.high + 0.06, cabRear - kind.long * 0.1],
		[kind.wide * 1.0, 0.1, kind.long * 0.23],
		PART.frame,
	);
	for (const side of [-1, 1] as const)
		out.box(
			[side * kind.wide * 0.48, kind.high - 0.75, cabRear - 0.05],
			[0.04, 0.7, 0.9],
			PART.glass,
		);
	// The tender: a boxy tank with coal showing over it.
	out.box(
		[
			0,
			(kind.floor + kind.high * 0.78) / 2,
			(tenderRear + cabRear - kind.long * 0.22) / 2,
		],
		[
			kind.wide * 0.92,
			kind.high * 0.78 - kind.floor,
			cabRear - kind.long * 0.22 - tenderRear,
		],
		PART.body,
	);
	out.box(
		[0, kind.high * 0.8, (tenderRear + cabRear - kind.long * 0.22) / 2],
		[kind.wide * 0.8, 0.22, cabRear - kind.long * 0.24 - tenderRear],
		PART.frame,
	);
	// Drivers with their rods, small wheels at the front, and wheels under the tender.
	const driverZ = Array.from(
		{ length: kind.drivers },
		(_, k) => front - kind.long * 0.42 - k * (kind.driver + 0.25),
	);
	for (const z of driverZ)
		for (const side of [-1, 1])
			out.bar(
				"x",
				[side * kind.wide * 0.34, driverR, z],
				driverR,
				0.16,
				PART.gear,
				22,
			);
	for (const side of [-1, 1] as const) {
		out.box(
			[side * kind.wide * 0.4, driverR, driverZ[0]! + 0.3],
			[0.08, 0.16, (driverZ.at(-1)! - driverZ[0]!) * -1 + 0.6],
			PART.gear,
		);
		for (const z of [front - 0.9, front - 2.1])
			out.bar(
				"x",
				[side * kind.wide * 0.34, 0.42, z],
				0.42,
				0.14,
				PART.gear,
				14,
			);
	}
	wheels(
		out,
		kind,
		[tenderRear + 1.6, cabRear - kind.long * 0.3],
		0.43,
		PART.gear,
	);
}

/** A train. The same values and seed make the same shape; the seed is kept for what may later be rough. */
export function train(kind: TrainKind, seed = 0): Mesh {
	seeded(seed);
	within("long", kind.long, 3, 60);
	within("wide", kind.wide, 2, 4);
	within("high", kind.high, 2, 5);
	within("floor", kind.floor, 0.5, 1.6);
	within("nose", kind.nose, 0, kind.long * 0.62);
	within("tipWide", kind.tipWide, 0.1, 1);
	within("tipHigh", kind.tipHigh, 0.2, 1);
	within("boxiness", kind.boxiness, 2, 6);
	within("trailer", kind.trailer, 3, 60);
	counted("doors", kind.doors, 0, 6);
	counted("pantographs", kind.pantographs, 0, 2);
	if (kind.power === "steam") {
		within("driver", kind.driver, 0.5, 2.2);
		counted("drivers", kind.drivers, 2, 5);
		within("boiler", kind.boiler, 1, 2.6);
	} else if (kind.power !== "electric")
		throw new RangeError(
			`power is electric or steam, not ${String(kind.power)}`,
		);
	const out = new Making();
	if (kind.power === "steam") steam(out, kind);
	else electric(out, kind);
	return out.mesh();
}
