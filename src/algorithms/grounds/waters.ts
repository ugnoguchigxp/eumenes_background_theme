/** A river or a pond among all the rest: where its edge goes, how the ground goes down to it, and where a bridge lies over it. */
import { fbm2, hash2 } from "../value-noise";
import { clamp, mix, smooth } from "../vector";
import type { Layout, Spot } from "./layouts/kind";
import type { Scenery } from "./values";

/** A place on its edge, and the way from there onto the land. */
export type Rim = { x: number; z: number; out: Spot };
export type Waters = {
	/** How high its face is, and its bed. */
	level: number;
	bed: number;
	/** Whether its edge is built, and goes straight down; or else over how many metres the ground goes down to it. */
	sheer: boolean;
	slope: number;
	/** Metres from its edge: less than 0 in the water. */
	dry(x: number, z: number): number;
	/** How far the river's middle is to one side there, for the ground to be drawn along it. */
	aside(z: number): number;
	/** Its edge near by, line by line, the land always on the same side: it takes a while to find, so it is looked for once it is asked for. */
	readonly rims: readonly (readonly Rim[])[];
	/** Where its bridge lies, and from water's edge to water's edge. */
	bridge: { x: number; z: number; span: number };
};

/** How far one sees its edge as it is built, and beyond: so far the lines along it go. */
const [BACK, FRONT] = [-56, 15] as const;
/** A river goes straight as far as ships are seen to come; then it winds. */
const STRAIGHT = 24;
/** Where the pond begins that one stands before; and how broad the narrow place is that the bridge lies over. */
const SHORE = -3;
const NARROW = 4.6;
const STEP = 0.5;

/** The two joined, with no corner where they meet. */
function joined(a: number, b: number, round = 1.4) {
	const t = clamp(0.5 + (0.5 * (b - a)) / round);
	return mix(b, a, t) - round * t * (1 - t);
}
/** About how far a place is from the edge of an oval, less than 0 in it. */
function oval(x: number, z: number, wide: number, deep: number) {
	const far = Math.hypot(x / wide, z / deep);
	const steep = Math.hypot(x / wide ** 2, z / deep ** 2);
	return steep < 1e-6 ? -Math.min(wide, deep) : (far * (far - 1)) / steep;
}
type Dry = Waters["dry"];
/** Which way the land is from a place on the edge. */
function outwards(dry: Dry, x: number, z: number): Spot {
	const e = 0.08;
	const [dx, dz] = [
		dry(x + e, z) - dry(x - e, z),
		dry(x, z + e) - dry(x, z - e),
	];
	const long = Math.hypot(dx, dz) || 1;
	return [dx / long, dz / long];
}
/** Along the edge from near `from`, until it is back there or has left what is seen. */
function traced(dry: Dry, from: Spot): Rim[] {
	const line: Rim[] = [];
	let [x, z] = from;
	const settle = () => {
		for (let i = 0; i < 4; i++) {
			const [nx, nz] = outwards(dry, x, z);
			const off = dry(x, z);
			[x, z] = [x - nx * off, z - nz * off];
		}
	};
	settle();
	for (let k = 0; k < 600; k++) {
		const out = outwards(dry, x, z);
		line.push({ x, z, out });
		[x, z] = [x + out[1] * STEP, z - out[0] * STEP];
		settle();
		if (z < BACK || z > FRONT) return line;
		if (k > 8 && Math.hypot(x - line[0]!.x, z - line[0]!.z) < STEP * 0.8)
			return [...line, line[0]!];
	}
	return line;
}

/** The water of a layout that has some; the same values and seed make the same. */
export function watersOf(
	{ water }: Layout,
	own: Scenery,
	seed: number,
): Waters | undefined {
	if (!water) return undefined;
	const sheer = own.bank === "wall" || own.bank === "piles";
	const { level, bed, slope, least, most } = water;
	const wide = clamp(own.water, least, most);
	let rims: Waters["rims"] | undefined;
	const both = { level, bed, slope: sheer ? 0 : slope, sheer };
	/** Where nobody has built its edge, that goes in and out a little. */
	const loose = sheer ? 0 : 1;
	if (water.is === "river") {
		const side = hash2(seed, 5, 3) < 0.5 ? -1 : 1;
		const aside = (z: number) =>
			own.winding *
			side *
			(13 * smooth(STRAIGHT, 62, -z) +
				22 * Math.sin(Math.max(0, -z - 52) / 48) -
				9 * smooth(20, 70, z));
		const dry = (x: number, z: number) => {
			const e = 0.5;
			const lean = (aside(z + e) - aside(z - e)) / (2 * e);
			const far = Math.abs(z);
			const more = 1.5 * own.winding * smooth(28, 70, far);
			const wavy =
				loose *
				0.9 *
				(fbm2(x / 3.4, z / 3.4, seed + 2) - 0.5) *
				smooth(2, 5, far);
			return (
				(Math.abs(x - aside(z)) - wide / 2 - more) / Math.hypot(1, lean) + wavy
			);
		};
		return {
			...both,
			dry,
			aside,
			get rims() {
				return (rims ??= [
					traced(dry, [aside(FRONT - 0.2) + wide / 2, FRONT - 0.2]),
					traced(dry, [aside(BACK + 0.2) - wide / 2, BACK + 0.2]),
				]);
			},
			bridge: { x: 0, z: 0, span: wide },
		};
	}
	const half = wide / 2;
	const deep = clamp(half * 0.62, 3.6, 9);
	const [x0, z0] = [0.4, SHORE - deep];
	/** Behind it is a second one, and between the two the narrow place. */
	const bridge = {
		x: x0 - 0.42 * half,
		z: SHORE - 2 * deep - 2.6,
		span: NARROW,
	};
	const dry = (x: number, z: number) => {
		const wavy =
			own.winding *
			2.4 *
			(fbm2(x / 4.6, z / 4.6, seed + 2) - 0.5) *
			smooth(-SHORE + 0.8, -SHORE + 3.4, -z);
		const first = oval(x - x0, z - z0, half, deep) + wavy;
		if (own.bridge === "none") return first;
		const { x: bx, z: bz, span } = bridge;
		const [dx, dz] = [
			Math.abs(x - bx) - span / 2,
			Math.max(z - (bz + 3.2 + 0.12 * deep), bz - 3.4 - z),
		];
		const between =
			Math.min(0, Math.max(dx, dz)) +
			Math.hypot(Math.max(0, dx), Math.max(0, dz));
		const second = oval(x - bx + 1.2, z - (bz - 6.2), 6.4, 3.6) + wavy;
		return joined(joined(first, between), second);
	};
	return {
		...both,
		dry,
		aside: () => 0,
		get rims() {
			return (rims ??= [traced(dry, [x0, SHORE])]);
		},
		bridge,
	};
}
/** How high the ground is so many metres from the water's edge, under it too: `land` is how high it is further off. */
export function shoreAt(
	{ level, bed, slope, sheer }: Waters,
	far: number,
	land = 0,
) {
	if (sheer) return far > 0 ? land : bed;
	if (far >= slope) return land;
	if (far > 0) {
		// (Steeper in the middle, but never as a wall is.)
		const t = far / slope;
		return mix(level - 0.02, land, 0.72 * t + 0.28 * smooth(0, 1, t));
	}
	return mix(level - 0.02, bed, smooth(0, 2.2, -far));
}
