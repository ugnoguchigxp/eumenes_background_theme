/** How one gets off a platform's end on the level: down its slope, or on one with handrails, and on boards over the rails. */
import { rampValues } from "../climbs";
import {
	board,
	type Built,
	frame,
	type Of,
	type P,
	quad,
	type Rgb,
	toned,
} from "../house/pieces";
import { fenced, GROUND, type Platform } from "./deck";
import type { Flight } from "./exits";
import type { Made } from "./roofs";
import type { Lasting, Renewed, StationAsked, Tell } from "./styles";
import { gauge } from "./track";
import type { Land } from "./values";

/** An end that slopes down to the rails, as all of them did: it goes on from `x` for `long` metres. */
export type Slope = { on: number; x: number; long: number };
/** Boards between the rails, so that one walks over them. */
export type Boards = { x: P; z: P };
/** Metres along for each that it goes down. */
const STEEP = 8;
/** How high the boards lie, and how wide the way over them is. */
const [OVER, WIDE] = [-0.012, 2.4] as const;

export function endsOf(
	asked: StationAsked,
	platforms: readonly Platform[],
	tracks: readonly { z: number }[],
	seed: number,
	tell: Tell,
	/** Whether from each platform there is another way over the rails, or under them. */
	crossed: boolean,
): { slopes: Slope[]; boards: Boards[]; ramps: Flight[] } {
	const { long, ramp, laid, seen } = asked;
	const none = { slopes: [], boards: [], ramps: [] };
	if (laid === "terminus") {
		if (ramp)
			tell(
				"ramp",
				"where the rails end the ground is as high as the platforms",
				0,
			);
		return none;
	}
	const over = asked.crossing === "boards" || (!crossed && laid !== "side");
	if (over && asked.crossing !== "boards")
		tell(
			"crossing",
			"one has to get over the rails, and does so on boards",
			"boards",
		);
	const wheels = ramp || (over && seen === "now");
	const end = long / 2;
	const slopes: Slope[] = [];
	const ramps: Flight[] = [];
	let far = end;
	for (const [on, { front, back, rails, high }] of platforms.entries()) {
		if (!over && !(ramp && on === 0)) continue;
		const rise = high - OVER;
		if (!wheels) {
			slopes.push({ on, x: end, long: rise * STEEP });
			far = Math.max(far, end + rise * STEEP);
			continue;
		}
		const wide = Math.min(2, front - back - 1.2);
		if (wide < rampValues.wide.least) {
			tell("ramp", "the platform is too narrow for one", 0);
			continue;
		}
		const run = rise * 12 + 1.5 * (Math.ceil(rise / 0.75) - 1);
		const z =
			rails.front && rails.back
				? (front + back) / 2
				: rails.front
					? back + 0.4 + wide / 2
					: front - 0.4 - wide / 2;
		ramps.push({
			on,
			kind: "ramp",
			asked: { rise, wide, guard: "rails" },
			x: end + run,
			y: OVER,
			z,
			turn: Math.PI / 2,
			seed: (seed + on * 17) % 1000,
		});
		far = Math.max(far, end + run);
	}
	if (!over) return { slopes, boards: [], ramps };
	const zs = tracks.map(({ z }) => z);
	const sides = platforms.flatMap(({ front, back }) => [front, back]);
	const z: P = [
		Math.min(...zs.map((at) => at - 1.6), Math.min(...sides) + 0.6),
		Math.max(...zs.map((at) => at + 1.6), Math.max(...sides) - 0.6),
	];
	return { slopes, boards: [{ x: [far, far + WIDE], z }], ramps };
}

/** What keeps one from going off a platform's ends, wherever none of them goes on: neither down a slope nor on to another floor. */
export function closed(
	made: Made,
	{ x, front, back, high }: Platform,
	{ fence }: Lasting,
	paint: Rgb,
	/** Whether its left end goes on, and its right one; and where a slope with handrails begins at that. */
	[left, right]: readonly [boolean, boolean],
	ramp?: P,
) {
	// (It begins past the fence along the back: that is thicker if it is a wall.)
	const by = fence === "brick" ? 0.29 : 0.2;
	const all: P = [back + by, front - by];
	const own = (at: number, free: readonly P[]) => {
		// (Turned so, the frame's x runs away from who watches.)
		const f = frame([at, high, 0], Math.PI / 2);
		for (const [a, b] of free) fenced(made, f, [-b, -a], fence, paint);
	};
	if (!left) own(x[0] + 0.12, [all]);
	if (!right)
		own(
			x[1] - 0.12,
			ramp
				? [
						[all[0], ramp[0]],
						[ramp[1], all[1]],
					]
				: [all],
		);
}
/** The slope, its floor and its sides. */
export function sloped(
	out: Built,
	{ x, long }: Slope,
	{ front, back, high, rails }: Platform,
	look: Lasting,
	fresh: Renewed,
) {
	const f = frame([0, 0, 0]);
	const [a, b] = [
		front - (rails.front ? look.lip.out : 0),
		back + (rails.back ? look.lip.out : 0),
	];
	const foot = x + long;
	quad(
		out,
		f,
		[
			[x, high - 0.003, a],
			[foot, OVER, a],
			[foot, OVER, b],
			[x, high - 0.003, b],
		],
		fresh.floor,
		{ from: [x, -a] },
	);
	for (const [z, way] of [
		[a, 1],
		[b, -1],
	] as const) {
		const [p, q] = way > 0 ? [x, foot] : [foot, x];
		const at = (own: number) => (own === x ? high : OVER);
		quad(
			out,
			f,
			[
				[p, GROUND, z],
				[q, GROUND, z],
				[q, at(q), z],
				[p, at(p), z],
			],
			look.wall,
			{ from: [p, GROUND] },
		);
	}
	quad(
		out,
		f,
		[
			[foot, GROUND, a],
			[foot, GROUND, b],
			[foot, OVER, b],
			[foot, OVER, a],
		],
		look.wall,
	);
}

/** The way over the rails: wood, or later plates of rubber. */
export function boarded(
	out: Built,
	{ x, z }: Boards,
	tracks: readonly { z: number }[],
	land: Land,
	wood: boolean,
) {
	const f = frame([0, 0, 0]);
	const half = gauge[land] / 2;
	const cuts: P[] = [];
	let from = z[0];
	for (const at of tracks.map((it) => it.z).toSorted((a, b) => a - b)) {
		cuts.push(
			[from, at - half - 0.075],
			[at - half + 0.055, at + half - 0.055],
		);
		from = at + half + 0.075;
	}
	cuts.push([from, z[1]]);
	for (const [k, [a, b]] of cuts.entries()) {
		if (b - a < 0.05) continue;
		const many = wood ? Math.max(1, Math.round((b - a) / 0.24)) : 1;
		for (let n = 0; n < many; n++) {
			const [p, q] = [a + ((b - a) * n) / many, a + ((b - a) * (n + 1)) / many];
			const of: Of = wood
				? {
						stuff: "timber",
						tint: toned([0.41, 0.365, 0.31], 0.9 + 0.05 * ((n * 3 + k) % 4)),
						seed: (n * 41 + k * 17) % 256,
					}
				: { stuff: "asphalt", tint: [0.4, 0.4, 0.395], seed: 5 + k };
			board(
				out,
				f,
				[x[0], GROUND, p + (wood ? 0.005 : 0)],
				[x[1], OVER, q - (wood ? 0.005 : 0)],
				of,
				{ but: "d" },
			);
		}
	}
}
