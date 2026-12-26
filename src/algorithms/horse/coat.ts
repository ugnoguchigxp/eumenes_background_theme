/** What colour a horse is at each place of it, as it stands in its skeleton's own pose. */
import { hash, randomOf } from "../random";
import { clamp, mix, smooth, type V } from "../vector";
import type { Measures } from "./build";
import type { Skeleton } from "./skeleton";
import type { HorseAsked } from "./values";

/** As a page writes colours, 0 to 1. */
export type Rgb = readonly [number, number, number];
const rgb = (hex: string): Rgb =>
	[1, 3, 5].map(
		(k) => Number.parseInt(hex.slice(k, k + 2), 16) / 255,
	) as unknown as Rgb;
export const blend = (a: Rgb, b: Rgb, t: number): Rgb => [
	mix(a[0], b[0], t),
	mix(a[1], b[1], t),
	mix(a[2], b[2], t),
];

type Coat = {
	body: Rgb;
	/** The lower legs and the rims of the ears; the hair of the mane and the tail; under the belly; and about the mouth. */
	points: Rgb;
	mane: Rgb;
	under: Rgb;
	mouth: Rgb;
};
const coat = (
	body: string,
	points: string,
	mane: string,
	under: string,
	mouth: string,
): Coat => ({
	body: rgb(body),
	points: rgb(points),
	mane: rgb(mane),
	under: rgb(under),
	mouth: rgb(mouth),
});
const bay = coat("#7d523a", "#2f2927", "#2b2625", "#94694c", "#3c3230");
const greys = coat("#a3a19f", "#5d5b5c", "#c9c6c1", "#b9b6b2", "#4c494a");
const pale = coat("#dcd6cc", "#c9c1b6", "#e6e1d8", "#e2dcd3", "#8b7f7a");
const coats: Record<HorseAsked["coat"], Coat> = {
	bay,
	"dark-bay": coat("#4f3a31", "#262223", "#242122", "#6d4e3e", "#5a4338"),
	black: coat("#443e3c", "#332f2f", "#36322f", "#4c4643", "#393433"),
	chestnut: coat("#93593b", "#7d4a33", "#a26a47", "#a97251", "#6d4a3c"),
	liver: coat("#5f3d31", "#4d332b", "#6c4a3a", "#734d3e", "#46332d"),
	palomino: coat("#bf9560", "#b48a59", "#e3d6bd", "#d0ab7a", "#7d6552"),
	buckskin: coat("#b89a6c", "#35302c", "#2e2a29", "#cbb088", "#463c36"),
	dun: coat("#a98e6d", "#4a403a", "#3d3733", "#c2ab8a", "#574a42"),
	grey: greys,
	dapple: { ...greys, body: rgb("#8d8c8d"), mane: rgb("#b5b2ae") },
	white: pale,
	roan: coat("#8f8482", "#3b3636", "#343131", "#a59a97", "#474142"),
	pinto: bay,
	leopard: { ...pale, mane: rgb("#a79c92") },
};
export const PALE: Rgb = rgb("#e6dfd4");
const DARK = rgb("#4a3a33");
const HORN = { dark: rgb("#5d554e"), pale: rgb("#a8967e") };

/** Smooth noise in space, about -1 to 1: `seed` picks which. */
function noise(seed: number, x: number, y: number, z: number) {
	const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
	const [u, v, w] = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t)) as [
		number,
		number,
		number,
	];
	const at = (a: number, b: number, c: number) =>
		(hash(seed, i + a, j + b, k + c) / 4294967296) * 2 - 1;
	const row = (b: number, c: number) => mix(at(0, b, c), at(1, b, c), u);
	return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
const cloudy = (seed: number, x: number, y: number, z: number) =>
	(noise(seed, x, y, z) + 0.5 * noise(seed + 1, x * 2, y * 2, z * 2)) / 1.2;

/** How far a place is from the middles of spots strewn through space, one to a box of so many metres; parts of that. */
function toSpot(seed: number, side: number, x: number, y: number, z: number) {
	const [px, py, pz] = [x / side, y / side, z / side];
	const [i, j, k] = [Math.floor(px), Math.floor(py), Math.floor(pz)];
	let least = 9;
	let own = 0;
	for (let a = -1; a < 2; a++)
		for (let b = -1; b < 2; b++)
			for (let c = -1; c < 2; c++) {
				const random = randomOf(seed, i + a, j + b, k + c);
				const d = Math.hypot(
					i + a + random() - px,
					j + b + random() - py,
					k + c + random() - pz,
				);
				if (d >= least) continue;
				least = d;
				own = random();
			}
	return { d: least, own };
}

/**
 * Its colour at a place; and how many metres within the edge of what is of the `second` colour that is (less than 0
 * outside), and within the edge of the horn: whoever draws it makes a clean edge of where that is 0.
 */
export type Painted = { colour: Rgb; second: number; horn: number };

export function painterOf(
	asked: HorseAsked,
	m: Measures,
	bones: Skeleton,
	seed: number,
) {
	const { high: H, old, foal } = m;
	const { head, spots, warp } = bones;
	const own = coats[asked.coat];
	const light = asked.tone * 0.16;
	const toned = (it: Rgb): Rgb =>
		light >= 0
			? blend(it, [0.93, 0.89, 0.83], light)
			: blend(it, [0.12, 0.1, 0.1], -light * 1.7);
	const leopard = asked.coat === "leopard";
	const pinto = asked.coat === "pinto";
	const pale = ["white", "leopard"].includes(asked.coat);
	const sock = asked.socks * 0.33 + (asked.socks > 0 ? 0.075 : 0);
	/** Along the head, 0 at the poll and 1 at the end of the muzzle, and out of it. */
	const onHead = (at: V) => {
		const [dy, dz] = [at[1] - head.at[1], at[2] - head.at[2]];
		return {
			s: (dy * head.along[0] + dz * head.along[1]) / head.long,
			v: (dy * head.out[0] + dz * head.out[1]) / head.long,
			aside: Math.abs(at[0]) / head.long,
			x: at[0] / head.long,
		};
	};
	/** How many parts of its head a place is within the white on its face. */
	const marked = (at: V) => {
		const { s, v, aside, x } = onHead(at);
		if (asked.star === "none" || v < -0.02 || s < 0 || s > 1.1) return -0.1;
		const wave = 0.008 * noise(seed + 7, x * 14, s * 14, 0);
		const star =
			0.048 -
			Math.hypot(x * 1.15, (s - 0.27) * 0.75) -
			0.018 * Math.abs(Math.sin(Math.atan2(s - 0.27, x) * 2)) +
			wave;
		const line = (wide: number, from: number, to: number) =>
			Math.min(wide - aside, s - from, to - s) + wave;
		const snip = 0.05 - Math.hypot(x, (s - 0.93) * 0.8) + wave;
		switch (asked.star) {
			case "star":
				return star;
			case "stripe":
				return Math.max(star, line(0.017 + 0.008 * Math.sin(s * 9), 0.2, 0.86));
			case "blaze":
				return Math.max(star, line(0.056 + 0.012 * Math.sin(s * 7), 0.12, 1.1));
			case "snip":
				return snip;
			default:
				return line(0.12, 0.1, 1.2);
		}
	};
	const patches = (at: V) =>
		cloudy(
			seed + 3,
			(Math.abs(at[0]) * 1.2 + (at[0] > 0 ? 7.3 : 0)) / (0.3 * H),
			at[1] / (0.36 * H),
			at[2] / (0.34 * H),
		) *
			0.32 *
			H +
		0.012 * H;

	return {
		mane: toned(own.mane),
		horn: asked.socks > 0.02 || pale ? HORN.pale : HORN.dark,
		/** What is of another colour with a clean edge. */
		second: leopard ? DARK : PALE,
		/** At a place of the skin; `leg`: how much of it is of a leg, `face`: of the head. */
		at(at: V, hoof: number): Painted {
			const [x, y, z] = at;
			const high = y / H;
			let colour = own.body;
			// Darker over the back and lighter under the belly, and all of it a little clouded.
			colour = blend(
				colour,
				own.under,
				0.75 * smooth(0.66, 0.5, high) * smooth(0.42, 0.5, high),
			);
			colour = blend(
				colour,
				own.points,
				0.12 + 0.12 * noise(seed, x * 5, y * 5, z * 5),
			);
			const { s, v } = onHead(at);
			const onFace = s > -0.1 && z > spots.neck4[2];
			const leg = onFace ? 0 : smooth(warp(0.44), warp(0.33), high);
			colour = blend(colour, own.points, leg);
			if (asked.coat === "dun") {
				// The dark line down its back, and the bars on its legs.
				colour = blend(
					colour,
					own.points,
					smooth(0.022 * H, 0.012 * H, Math.abs(x)) *
						smooth(0.86, 0.9, high) *
						(z < spots.neck2[2] ? 0.85 : 0),
				);
			}
			if (asked.coat === "dapple" && !onFace) {
				const { d } = toSpot(seed + 5, 0.085 * H, x, y, z);
				const on = smooth(0.42, 0.55, high) * (1 - leg);
				colour = blend(colour, own.under, on * 0.85 * smooth(0.62, 0.3, d));
			}
			if (asked.coat === "roan" && !onFace)
				colour = blend(
					colour,
					own.under,
					0.25 * (1 - leg) * noise(seed + 2, x * 60, y * 60, z * 60),
				);
			if (onFace) {
				colour = blend(colour, own.mouth, 0.85 * smooth(0.76, 0.95, s));
				// (Round the eye the skin shows.)
				colour = blend(
					colour,
					blend(own.points, own.body, 0.35),
					0.8 * smooth(0.075, 0.045, Math.hypot((s - 0.315) * 0.8, v - 0.055)),
				);
				colour = blend(
					colour,
					[0.62, 0.6, 0.58],
					0.45 * old * smooth(0.95, 0.5, s) * smooth(0.02, 0.26, s),
				);
			}
			if (foal)
				colour = blend(colour, own.under, 0.35 * foal * (onFace ? 0.4 : 1));
			let second = -0.1;
			if (leopard) {
				const { d, own: size } = toSpot(seed + 4, 0.105 * H, x, y, z);
				second = (0.13 + 0.17 * size - d) * 0.105 * H;
				if (onFace && s > 0.3) second = -0.1;
			} else if (!pale) {
				second = marked(at) * head.long;
				if (sock && !onFace) {
					const wave =
						0.018 * noise(seed + 9, x * 30, z * 30, at[0] > 0 ? 3 : 8);
					second = Math.max(second, (sock + wave - high) * H);
				}
				if (pinto && !onFace)
					second = Math.max(second, patches(at), (0.34 - high) * H);
			}
			return { colour: toned(colour), second, horn: hoof };
		},
		/** The inside of an ear, and its rim. */
		ear: (inner: number, up: number): Rgb =>
			toned(
				blend(
					inner ? blend(own.points, own.under, 0.35) : own.body,
					own.points,
					clamp(inner * 0.3 + 0.75 * smooth(0.6, 1, up)),
				),
			),
		lid: toned(blend(own.points, own.body, 0.35)),
	};
}
export type Painter = ReturnType<typeof painterOf>;
