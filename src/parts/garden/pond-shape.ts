import { mix, smooth } from "../vector";
import { noise2 } from "../value-noise";
import { POND } from "./tour";

/**
 * A pond that the way goes over: its outline, its banks and its island, by `l`, metres along the way from where its
 * district begins, and `v`, metres to the side that it lies open on. Its water lies `WATER` over the path's face.
 */
export const WATER = -0.5;

/** Rounds that run into one another: where their middles are and how wide they are. */
const rounds = [
	[24, 0, 8.2],
	[21, 11, 9.4],
	[32, 16, 8.6],
	[13.5, 17.5, 6],
	[29, -8.5, 7.8],
	[20, -12.5, 5.6],
] as const;
/** Over how many metres they do so. */
const BLEND = 3.2;
/** Metres from (`l`, `v`) to the water's edge: more than 0 on land. */
export function toWater(l: number, v: number) {
	let near = Infinity;
	for (const [a, b, r] of rounds) {
		const d = Math.hypot(l - a, v - b) - r;
		if (near === Infinity) {
			near = d;
			continue;
		}
		const share = Math.max(0, BLEND - Math.abs(near - d)) / BLEND;
		near = Math.min(near, d) - (share * share * BLEND) / 4;
	}
	// (No edge is quite even.)
	return near + 0.9 * (noise2(l * 0.34 + 5, v * 0.34 + 40, 13) - 0.5);
}

/** Its island: the middle, and half its length and width; turned by so much. */
export const island = {
	at: [24.5, 12.4],
	half: [3.6, 2.3],
	turn: 0.5,
} as const;
/** About how many metres from (`l`, `v`) to the island's edge: less than 0 on it. */
export function toIsland(l: number, v: number) {
	const [c, s] = [Math.cos(island.turn), Math.sin(island.turn)];
	const [x, y] = [l - island.at[0], v - island.at[1]];
	const out = Math.hypot(
		(x * c + y * s) / island.half[0],
		(y * c - x * s) / island.half[1],
	);
	return (
		(out - 1) * island.half[1] + 0.5 * (noise2(l * 0.6, v * 0.6 + 9, 17) - 0.5)
	);
}
/** Metres from (`l`, `v`) to dry land or, less than 0, how far from the water one is there. */
export const toShore = (l: number, v: number) =>
	Math.min(-toWater(l, v), toIsland(l, v));

/** Where water falls into it, over the edge furthest from the way; `out`: which way the land rises behind that. */
export const fall = { l: 40.2, v: 15.2, out: [0.985, 0.17] } as const;
/** How much higher the ground lies there, for the hill that the water comes down from. */
export function hillHigh(l: number, v: number) {
	const [x, y] = [l - fall.l, v - fall.v];
	const to = x * fall.out[0] + y * fall.out[1];
	const aside = y * fall.out[0] - x * fall.out[1];
	return (
		2.15 *
		smooth(0.2, 2.6, to) *
		smooth(0, 1.4, toWater(l, v)) *
		smooth(6.4, 1.2, Math.hypot(Math.max(0, to - 2.6), aside * 0.8))
	);
}

/** How high the ground is there, whose banks would lie `high` without the pond. */
export function shoreHigh(l: number, v: number, high: number) {
	const land = toWater(l, v);
	const isle = -toIsland(l, v);
	// Its bed goes down from the edge, and is level further out.
	const bed = WATER - 0.95 * smooth(0, 3.4, -land) - 0.02;
	if (isle > 0)
		return WATER - 0.02 + 0.62 * smooth(0, 1.9, isle) + 0.05 * noise2(l, v, 19);
	if (land <= 0) return bed;
	const up = smooth(0, 3, land);
	const shore =
		WATER -
		0.02 +
		(high - WATER + 0.02) * (0.35 * Math.min(1, land / 0.8) + 0.65 * up);
	// The way itself goes on level on a tongue of land till it is on the bridge, whose ends are let into that.
	const [first, last] = crossing;
	const past = l < (first + last) / 2 ? l - first : last - l;
	const tongue = smooth(2.6, 1, Math.abs(v)) * smooth(-0.1, -0.6, past);
	return mix(
		shore,
		Math.max(shore, high - 0.05 * smooth(-1.4, -0.75, past)),
		tongue,
	);
}

/** Where the water begins and ends on the way itself: between them the bridge lies. */
export const crossing = (() => {
	const edge = (from: number, step: number) => {
		let l = from;
		while (toWater(l, 0) > 0) l += step;
		return l;
	};
	return [edge(6, 0.05), edge(POND - 6, -0.05)] as const;
})();

/** Places along the water's edge, `step` metres apart, going round; and which way the land lies there. */
export const shoreline = (() => {
	const step = 0.35;
	const lean = (l: number, v: number) => {
		const e = 0.05;
		const x = toWater(l + e, v) - toWater(l - e, v);
		const y = toWater(l, v + e) - toWater(l, v - e);
		const long = Math.hypot(x, y) || 1;
		return [x / long, y / long] as const;
	};
	const all: { l: number; v: number; out: readonly [number, number] }[] = [];
	let [l, v] = [crossing[0], 0];
	do {
		const out = lean(l, v);
		all.push({ l, v, out });
		[l, v] = [l - out[1] * step, v + out[0] * step];
		// (Back onto it: a step goes straight on.)
		for (let k = 0; k < 3; k++) {
			const [x, y] = lean(l, v);
			const off = toWater(l, v);
			[l, v] = [l - x * off, v - y * off];
		}
	} while (
		all.length < 600 &&
		(all.length < 8 || Math.hypot(l - crossing[0], v) > step * 0.8)
	);
	return all;
})();

/** Another pond's rounds: of the one that a corridor goes over (`Span.wet`), by metres along that and to its right. */
const pool = [
	[15, 0, 6.2],
	[10.6, -5.4, 3.7],
	[19.4, -5, 2.9],
	[18.6, 5.2, 4],
	[11.4, 5.4, 2.6],
] as const;
/** Metres from there to its edge, less than 0 in it. */
export function toPool(l: number, u: number) {
	let near = Infinity;
	for (const [a, b, r] of pool) {
		const d = Math.hypot(l - a, u - b) - r;
		const share = Math.max(0, 2 - Math.abs(near - d)) / 2;
		near = Math.min(near, d) - (share * share) / 2;
	}
	return near + 0.7 * (noise2(l * 0.5 + 9, u * 0.5 + 30, 47) - 0.5);
}
