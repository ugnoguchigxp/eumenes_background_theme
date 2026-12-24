import { add, cross, dot, sub, unit, type V } from "../vector";
import { slab, tube, type Works } from "../works/shape";
import { joiner } from "./joiner";
import { court, type Place, veranda } from "./kinds";
import type { Thing } from "./models";

/** The hall's end walls stand so far from the middle of its veranda, along it. */
export const HALL_END = court.wide / 2 + veranda.past;
/**
 * The hall behind a veranda. Its great roof starts over the veranda's eaves and is steeper: `eaves` where it starts, how
 * high that is over the ground, how much it climbs for each metre inwards, and where its ridge runs; all by `away`.
 */
export const hall = {
	eaves: 0.92,
	high: 3.92,
	rise: 0.6,
	ridge: -6.2,
	/** Its back wall, and how far the roof reaches out past its end walls. */
	back: -12.6,
	past: 0.8,
} as const;
/**
 * At an end that one comes to over a path a skirt of tiles (./hall-ends.ts) reaches so far out past its wall; the great
 * roof's verge, which ends sooner, goes down to where the skirt goes on from under it.
 */
export const OUT = 1.63;
export const HIPPED = {
	away: hall.eaves - (OUT - hall.past),
	up: hall.high + hall.rise * (OUT - hall.past),
} as const;
/** How high the great roof lies over a place `away` from the veranda's edge. */
export const topOf = (away: number) =>
	hall.high +
	hall.rise * (hall.eaves - hall.ridge - Math.abs(away - hall.ridge));

/** A board in a court's own axes with these corners, its face towards `out_`: whichever way round they are given. */
export function boardIn(
	out: Works,
	place: Place,
	corners: readonly V[],
	facing: V,
	thick: number,
	of: Omit<Parameters<typeof slab>[3], "along"> & { along: V },
) {
	const { way } = joiner(out, place);
	const at = corners.map((p) => place(...p));
	const normal = cross(sub(at[1]!, at[0]!), sub(at[2]!, at[0]!));
	slab(out, dot(normal, way(...facing)) < 0 ? at.reverse() : at, thick, {
		...of,
		along: way(...of.along),
	});
}

/** One face of a tiled roof: `low` and `high`, the ends of its eaves and of its ridge, `from` one side to the other. */
export function tiledFace(
	out: Works,
	place: Place,
	[lowA, lowB]: readonly [V, V],
	[highA, highB]: readonly [V, V],
	{ rows, seed }: { rows: number; seed: number },
) {
	const { way } = joiner(out, place);
	const own = [lowA, lowB, highB, highA].map((p) => place(...p)) as [
		V,
		V,
		V,
		V,
	];
	let normal = unit(cross(sub(own[1], own[0]), sub(own[3], own[0])));
	const up = normal[1] < 0 ? -1 : 1;
	normal = [normal[0] * up, normal[1] * up, normal[2] * up];
	const down = unit(sub(own[0], own[3]));
	slab(out, up < 0 ? [...own].reverse() : own, 0.07, {
		stuff: "tile",
		shade: 0.8,
		seed,
		along: down,
	});
	if (!rows) return;
	const long = Math.hypot(...sub(lowB, lowA));
	const along = way(...unit(sub(lowB, lowA)));
	const many = Math.floor((long - 0.14) / rows);
	const first = (long - many * rows) / 2;
	for (let k = 0; k <= many; k++) {
		const [foot, head] = [own[0], own[3]].map((p) =>
			add(add(p, along, first + k * rows), normal, 0.012),
		) as [V, V];
		tube(
			out,
			[
				[add(foot, down, 0.03), 0.066],
				[add(head, down, 0.02), 0.066],
			],
			{ stuff: "tile", shade: 1.05, seed: (k + seed) % 37, sides: 8 },
		);
	}
}

/** Flat tiles one on the other along a ridge from `a` to `b`, and round ones over them. */
export function ridgeOf(
	out: Works,
	place: Place,
	a: V,
	b: V,
	{ layers, wide }: { layers: number; wide: number },
) {
	const { put } = joiner(out, place);
	const each = 0.045;
	const along = Math.sign(b[0] - a[0]);
	const at = (p: V, h: number, on = 0): V => [
		p[0] + along * on,
		p[1] + h,
		p[2],
	];
	for (let k = 0; k < layers; k++)
		put(
			at(a, each * (k + 0.5)),
			at(b, each * (k + 0.5)),
			[each, wide * (k % 2 ? 0.8 : 1) * (1 - 0.04 * k)],
			{ stuff: "tile", shade: k % 2 ? 0.7 : 0.95, seed: 5 + k },
		);
	const top = each * layers + wide * 0.16;
	tube(
		out,
		[
			[place(...at(a, top, -0.02)), wide * 0.27],
			[place(...at(b, top, 0.02)), wide * 0.27],
		],
		{ stuff: "tile", seed: 6, sides: 9 },
	);
}

/** The tile that closes a ridge, at its end `at` and as large as is asked for; it looks the way `out_` goes. */
export function ridgeEnd(
	place: Place,
	at: V,
	out_: V,
	size: V,
	seed: number,
): Thing {
	const zero = place(0, 0, 0);
	const z = unit(sub(place(...out_), zero));
	return {
		model: "ridge-end",
		at: place(...at),
		along: cross([0, 1, 0], z),
		up: [0, 1, 0],
		size,
		moss: 0.1,
		seed,
	};
}
