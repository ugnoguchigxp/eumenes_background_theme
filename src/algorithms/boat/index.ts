/**
 * Boats for a river or a pond: what each kind measures, and its hull, drawn over ribs from the stern to the bow. A boat goes
 * along +z; its keel is lowest at y = 0, and it floats `draught` deep. Numbers alone.
 */
import { clamp, mix } from "../vector";

export type BoatKind = {
	long: number;
	wide: number;
	/** How deep it lies in the water, and how high its side is over that amidships. */
	draught: number;
	side: number;
	/** How high all of it is over the water: a mast, a roof. */
	high: number;
	/** How much higher its bow and its stern are than its side is. */
	bow: number;
	stern: number;
	/** How broad it still is right at its stern and its bow, as a part of all of it. */
	square: readonly [stern: number, bow: number];
	/** How flat its bottom is: 0, round, to 1, flat with upright sides. */
	flat: number;
};
export const boats = {
	/** For one who rows, of boards one over the next. */
	rowing: {
		long: 3.6,
		wide: 1.3,
		draught: 0.18,
		side: 0.34,
		high: 0.6,
		bow: 0.2,
		stern: 0.1,
		square: [0.55, 0.02],
		flat: 0.45,
	},
	/** The small boat of old Japan: long, narrow and flat, its bow a single broad plank. */
	wasen: {
		long: 5.2,
		wide: 1.15,
		draught: 0.16,
		side: 0.3,
		high: 0.68,
		bow: 0.34,
		stern: 0.12,
		square: [0.72, 0.16],
		flat: 0.85,
	},
	/** The boat of the Chinese water towns, under a rounded mat, black as the rest of it. */
	sampan: {
		long: 5.4,
		wide: 1.4,
		draught: 0.2,
		side: 0.32,
		high: 1.35,
		bow: 0.26,
		stern: 0.24,
		square: [0.6, 0.42],
		flat: 0.75,
	},
	/** The boat of old Japan that one eats and drinks on, with a roof and paper windows. */
	yakata: {
		long: 6.8,
		wide: 1.9,
		draught: 0.26,
		side: 0.36,
		high: 1.95,
		bow: 0.3,
		stern: 0.2,
		square: [0.7, 0.2],
		flat: 0.85,
	},
	/** The long, low boat of narrow canals, with a cabin over most of it. */
	narrowboat: {
		long: 8.4,
		wide: 1.8,
		draught: 0.36,
		side: 0.42,
		high: 1.3,
		bow: 0.22,
		stern: 0.04,
		square: [0.85, 0.05],
		flat: 0.95,
	},
	/** A small one with a mast, its sail furled. */
	sail: {
		long: 4.8,
		wide: 1.6,
		draught: 0.26,
		side: 0.44,
		high: 5.2,
		bow: 0.2,
		stern: 0.04,
		square: [0.62, 0.02],
		flat: 0.3,
	},
	/** One of today with an engine, and a pane before the wheel. */
	motor: {
		long: 4.9,
		wide: 1.8,
		draught: 0.26,
		side: 0.52,
		high: 1.2,
		bow: 0.18,
		stern: 0,
		square: [0.9, 0.03],
		flat: 0.55,
	},
} as const satisfies Record<string, BoatKind>;
export type BoatName = keyof typeof boats;
export const boatNames = Object.keys(boats) as BoatName[];

/** Along it from the stern, 0, to the bow, 1: how far to either side its rim is, how high that is, and how high its keel. */
export function ribAt(
	{ wide, draught, side, bow, stern, square }: BoatKind,
	t: number,
) {
	const [aft, fore] = [clamp((0.45 - t) / 0.45), clamp((t - 0.45) / 0.55)];
	const full = 1 - (1 - square[0]) * aft ** 2.2 - (1 - square[1]) * fore ** 2.4;
	return {
		half: (wide / 2) * Math.max(0.02, full),
		top: draught + side + stern * aft ** 2 + bow * fore ** 2,
		keel: draught * 0.8 * aft ** 3 + draught * 1.35 * fore ** 3,
	};
}
/** From the keel, 0, to the rim, 1, up one rib: how far out, and how high. */
export function skinAt(own: BoatKind, t: number, up: number) {
	const { half, top, keel } = ribAt(own, t);
	// (A flat bottom goes straight out, and then the side up; a round one bends all the way.)
	const turn = mix(0.5, 0.62, own.flat);
	const out =
		up < turn
			? mix(
					Math.sin((up / turn) * 0.42 * Math.PI) * 0.86,
					(up / turn) * 0.84,
					own.flat,
				)
			: mix(0.86, 1, (up - turn) / (1 - turn));
	const low = mix(0.3, 0.06, own.flat);
	const high =
		up < turn
			? low * (up / turn) ** mix(2, 1, own.flat)
			: mix(low, 1, (up - turn) / (1 - turn));
	return { out: half * out, high: mix(keel, top, high) };
}
