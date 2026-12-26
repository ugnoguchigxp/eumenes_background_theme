/** One great roof over the rails and the platforms alike: bows from side to side, glass along the top of them, and a screen of glass at each end. */
import {
	bar,
	board,
	type Frame,
	type Of,
	type P,
	quad,
	type Rgb,
	toned,
	within,
} from "../house/pieces";
import { oblong, swept } from "../house/swept";
import type { V } from "../vector";
import { GROUND, type Platform } from "./deck";
import type { Crossing } from "./exits";
import type { Made } from "./roofs";
import { coverOf, MILK, PANE } from "./roofs";
import { dial } from "./clocks";
import type { Lasting, StationAsked, Tell } from "./styles";
import { BESIDE } from "./track";
import { paints } from "./values";

export type Vault = {
	/** Its bows along the rails, the first and the last of them at its ends. */
	xs: readonly number[];
	/** The middles of its columns across, the first of them nearer to who watches. */
	front: number;
	back: number;
	/** How high the bows begin over the rails, how much higher they go, and how deep they are. */
	spring: number;
	rise: number;
	rib: number;
	/** Up to there one sees out below the screens at its ends. */
	low: number;
	cover: "slate" | "corrugated" | "folded" | "glass" | "membrane";
	/** Bars riveted together, or one bent beam. */
	lattice: boolean;
	clock: boolean;
	paint: Rgb;
	seed: number;
};
/** From the middle of the last rails to what bears it, and so far behind a fence that stands. */
const [CLEAR, OUTSIDE] = [2.7, 0.34] as const;
/** Half of what a column's foot takes up along the rails, with a hand's breadth beside it. */
const FOOT = 0.45;
const STEPS = 16;
/** Glass lies from this of the steps to that one. */
const [OPEN, SHUT] = [5, 11] as const;

/**
 * Where it stands: over so much of the platforms as is asked for and nothing crosses, its columns beside all of the rails and
 * platforms, and none of them where one walks out. Nothing, if there is no such place.
 */
export function vaultOf(
	asked: StationAsked,
	{ bay: usual }: Lasting,
	platforms: readonly Platform[],
	tracks: readonly { z: number }[],
	{
		crossings,
		lanes,
		gaps,
	}: {
		crossings: readonly Crossing[];
		lanes: readonly {
			on: number;
			down: boolean;
			x: number;
			turn: number;
			long: number;
		}[];
		gaps: readonly { on: number; x: P; way: P }[];
	},
	seed: number,
	tell: Tell,
): Vault | undefined {
	const zs = tracks.map(({ z }) => z);
	const least = Math.max(CLEAR, BESIDE[asked.land] + 1);
	const [first, last] = [platforms[0]!, platforms.at(-1)!];
	/** Beside the last rails, or behind the fence of a platform. */
	const front = Math.max(Math.max(...zs) + least, first.front + OUTSIDE);
	const back = Math.min(Math.min(...zs) - least, last.back - OUTSIDE);
	const wide = front - back;
	const [left, right] = first.x;
	const stops = asked.laid === "terminus";
	const long = asked.covered * asked.long;
	const over = crossings.filter(({ kind }) => kind !== "passage");
	const busy: P[] = [
		...over.map(({ x, half }): P => [x - half, x + half]),
		...lanes
			.filter(({ down }) => !down && over.length)
			.map(({ x, turn, long }): P => {
				const end = x - Math.sign(turn) * long;
				return [Math.min(x, end), Math.max(x, end)];
			}),
	].toSorted((a, b) => a[0] - b[0]);
	const whole: P = stops ? [left, left + long] : [-long / 2, long / 2];
	const free: P[] = [];
	let from = whole[0];
	for (const [a, b] of [...busy, [right + 9, right + 9] as const]) {
		const to = Math.min(whole[1], a - 1.5);
		if (to > from) free.push([from, to]);
		from = Math.max(from, b + 1.5);
	}
	const best = free.toSorted((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
	if (!best || best[1] - best[0] < 16) {
		tell(
			"roof",
			"there is no room for one great roof beside what goes over the rails",
			"gable",
		);
		return;
	}
	if (busy.length)
		tell("covered", "one great roof ends where something goes over the rails");
	// None of its columns stands where one walks out; nor before the house at all, if there is another place.
	const xs =
		placed(
			best,
			wide,
			usual,
			stops,
			gaps.map(({ x }) => x),
		) ??
		placed(
			best,
			wide,
			usual,
			stops,
			gaps.map(({ way }) => way),
		);
	if (xs)
		return {
			xs,
			front,
			back,
			...bowOf(wide),
			cover: coverFor(asked, tell),
			lattice: asked.built === "1900" || asked.built === "1950",
			clock: asked.clock > 0,
			paint: paints[asked.paint] as Rgb,
			seed,
		};
	tell("roof", "its columns would stand where one walks out", "gable");
	return;
}
/** Where its bows stand along the rails: the wider it is the further apart, and none of them within what is `shut`. */
function placed(
	[from, to]: P,
	wide: number,
	usual: number,
	/** It begins right there, where the rails end. */
	fixed: boolean,
	shut: readonly P[],
) {
	const size = to - from;
	const many = Math.max(
		2,
		Math.round(size / Math.max(7, Math.min(10, 5 + wide * 0.09, usual * 2))),
	);
	for (const count of [many, many - 1, many + 1, many - 2, many + 2]) {
		const bay = size / count;
		if (count < 2 || bay < 4) continue;
		for (let k = 0; k * 0.25 < bay / 2; k++)
			for (const by of k && !fixed ? [k * 0.25, -k * 0.25] : [k * -0.25]) {
				// (It is shorter by that at one end.)
				const [a, b] = [Math.max(from, from + by), Math.min(to, to + by)];
				const xs = Array.from(
					{ length: count + 1 },
					(_, n) => a + ((b - a) * n) / count,
				);
				if (
					!xs.some((x) => shut.some(([p, q]) => x > p - FOOT && x < q + FOOT))
				)
					return xs;
			}
	}
}
function coverFor({ cover }: StationAsked, tell: Tell): Vault["cover"] {
	if (cover !== "tile") return cover;
	tell("cover", "tiles do not lie on a bow", "slate");
	return "slate";
}
/** The wider it is the higher it begins, and the deeper its bows are. */
function bowOf(wide: number) {
	const spring = Math.min(6.2, Math.max(4.7, 4 + wide * 0.055));
	const rise = wide * 0.3;
	return {
		spring,
		rise,
		rib: Math.min(1.1, Math.max(0.34, wide * 0.032)),
		low: spring + Math.max(0.5, rise * 0.24),
	};
}
type Own = Pick<Vault, "front" | "back" | "spring" | "rise" | "rib">;
/** A place on a bow, `by` in from its outer side: at 0 it begins in front, at 1 it is down again. */
function on({ front, back, spring, rise, rib }: Own, t: number, by: number): P {
	const half = (front - back + rib) / 2 - by;
	const a = t * Math.PI;
	return [
		(front + back) / 2 + half * Math.cos(a),
		spring + (rise + rib - by) * Math.sin(a),
	];
}
/** How high its bows' undersides are there; under none of it at all, `undefined`. */
export function vaultAt(vault: Vault, z: number, by = vault.rib) {
	const { front, back, spring, rise, rib } = vault;
	const half = (front - back + rib) / 2 - by;
	const s = (z - (front + back) / 2) / half;
	return Math.abs(s) > 1
		? undefined
		: spring + (rise + rib - by) * Math.sqrt(1 - s * s);
}

export function vaulted(made: Made, f: Frame, vault: Vault, look: Lasting) {
	const { xs, front, back, spring, rib, lattice, paint, cover, seed } = vault;
	const { shape, panes } = made;
	const [from, to] = [xs[0]!, xs.at(-1)!];
	const iron: Of = {
		stuff: "iron",
		tint: toned(paint, 0.96),
		seed: seed % 256,
	};
	const at = (x: number, t: number, by: number): V => {
		const [z, y] = on(vault, t, by);
		return [x, y, z];
	};
	const arc = (x: number, by: number, a = 0, b = STEPS) =>
		Array.from({ length: b - a + 1 }, (_, k) => at(x, (a + k) / STEPS, by));
	// What lies on it.
	const own = coverOf({ cover, seed }, look);
	const [lies, under] = [0.1, 0.17] as const;
	let gone = 0;
	for (let k = 0; k < STEPS; k++) {
		const [p, q] = [k / STEPS, (k + 1) / STEPS];
		const long = Math.hypot(
			...[0, 1].map((i) => on(vault, q, 0)[i]! - on(vault, p, 0)[i]!),
		);
		const clear =
			cover === "glass" || (cover !== "membrane" && k >= OPEN && k < SHUT);
		const top = [
			at(from, p, 0),
			at(to, p, 0),
			at(to, q, 0),
			at(from, q, 0),
		] as const;
		if (clear) quad(panes, f, top, MILK, { from: [from, gone] });
		else {
			quad(shape, f, top, own, { from: [from, gone] });
			quad(
				shape,
				f,
				[
					at(to, p, lies),
					at(from, p, lies),
					at(from, q, lies),
					at(to, q, lies),
				],
				cover === "membrane" ? own : look.under,
				{ open: [0.7, 0.7, 0.7, 0.7], from: [-to, gone] },
			);
		}
		gone += long;
	}
	const [glass, done] = cover === "glass" ? [0, STEPS] : [OPEN, SHUT];
	if (cover !== "membrane") {
		const bars = Math.round((to - from) / 1.3);
		for (let k = 0; k <= bars; k++)
			swept(
				shape,
				f,
				arc(from + 0.03 + ((to - from - 0.06) * k) / bars, 0.05, glass, done),
				oblong(0.05, 0.08),
				iron,
				{ right: [1, 0, 0] },
			);
	}
	// Beams along it, from bow to bow.
	for (let k = 1; k < STEPS; k++) {
		const [z, y] = on(vault, k / STEPS, under);
		board(
			shape,
			f,
			[from + 0.05, y - 0.08, z - 0.05],
			[to - 0.05, y + 0.05, z + 0.05],
			iron,
			{ but: "lr" },
		);
	}
	for (const [n, x] of xs.entries()) {
		if (lattice) {
			swept(shape, f, arc(x, under + 0.07), oblong(0.2, 0.1), iron, {
				right: [1, 0, 0],
			});
			swept(shape, f, arc(x, rib - 0.05), oblong(0.2, 0.1), iron, {
				right: [1, 0, 0],
			});
			for (let k = 0; k < STEPS * 2; k++) {
				const [p, q] = [k, k + 1].map((i) =>
					at(x, i / (STEPS * 2), i % 2 ? rib - 0.07 : under + 0.09),
				) as [V, V];
				bar(shape, f, p, q, 0.07, 0.05, iron, [1, 0, 0]);
			}
		} else
			swept(
				shape,
				f,
				arc(x, (under + rib) / 2),
				oblong(0.24, rib - under + 0.06),
				iron,
				{ right: [1, 0, 0] },
			);
		for (const [side, z] of [front, back].entries()) {
			const half = [lattice ? 0.17 : 0.13, rib / 2 + 0.02] as const;
			board(
				shape,
				f,
				[x - half[0], GROUND - 0.1, z - half[1]],
				[x + half[0], spring, z + half[1]],
				iron,
				{ but: "td" },
			);
			if (lattice) {
				const stone: Of = {
					stuff: "ashlar",
					tint: [0.56, 0.545, 0.5],
					seed: (seed + n * 7 + side) % 256,
				};
				board(
					shape,
					f,
					[x - 0.32, GROUND - 0.1, z - half[1] - 0.14],
					[x + 0.32, 0.5, z + half[1] + 0.14],
					stone,
					{ but: "d", laid: true },
				);
				for (const [y, more, high] of [
					[0.5, 0.05, 0.14],
					[spring - 0.72, 0.05, 0.1],
				] as const)
					board(
						shape,
						f,
						[x - half[0] - more, y, z - half[1] - more],
						[x + half[0] + more, y + high, z + half[1] + more],
						iron,
					);
			}
			// It is held upright along the rails too.
			for (const s of [-1, 1])
				if (xs[n + s] !== undefined)
					bar(
						shape,
						f,
						[x + s * half[0], spring - 1.7, z],
						[x + s * 1.5, spring - 0.42, z],
						0.1,
						0.1,
						iron,
					);
		}
	}
	for (const [z, s] of [
		[front, 1],
		[back, -1],
	] as const) {
		const out = z + s * (rib / 2 + 0.03);
		board(
			shape,
			f,
			[from - 0.06, spring - 0.45, z - 0.07],
			[to + 0.06, spring - 0.02, z + 0.07],
			iron,
		);
		// What runs off it.
		board(
			shape,
			f,
			[from - 0.09, spring - 0.12, Math.min(out, out + s * 0.18)],
			[to + 0.09, spring + 0.05, Math.max(out, out + s * 0.18)],
			{ ...iron, tint: toned(paint, 0.85) },
		);
	}
	screened(made, f, vault, iron, from, -1);
	screened(made, f, vault, iron, to, 1);
}
/** The screen at one end of it: a beam right across, uprights from there to the bow, and glass between them. */
function screened(
	{ shape, panes }: Made,
	f: Frame,
	vault: Vault,
	iron: Of,
	x: number,
	s: number,
) {
	const { low, rib, spring, rise, front, back, clock } = vault;
	const [mid, half] = [(front + back) / 2, (front - back - rib) / 2];
	// (Its glass begins where there is a hand's breadth of it.)
	const reach = half * Math.sqrt(1 - ((low + 0.12 - spring) / rise) ** 2);
	const wide = half * Math.sqrt(1 - ((low - 0.3 - spring) / rise) ** 2) + 0.1;
	board(
		shape,
		f,
		[x - 0.09, low - 0.3, mid - wide],
		[x + 0.09, low, mid + wide],
		iron,
	);
	const many = 2 * Math.max(2, Math.round(reach / 1.9));
	const zs = Array.from(
		{ length: many + 1 },
		(_, k) => mid - reach + (2 * reach * k) / many,
	);
	const top = (z: number) => vaultAt(vault, z)! + 0.04;
	const rows = rise + spring - low > 3.4 ? [0, 0.5, 1] : [0, 1];
	const up = (z: number, share: number) =>
		Math.min(top(z), low + (rise + spring - low) * share);
	for (const [k, z] of zs.entries()) {
		if (k && k < many)
			board(
				shape,
				f,
				[x - 0.05, low - 0.01, z - 0.04],
				[x + 0.05, top(z), z + 0.04],
				iron,
				{ but: "td" },
			);
		if (k === many) continue;
		const next = zs[k + 1]!;
		quad(
			panes,
			f,
			[
				[x, low, z],
				[x, low, next],
				[x, top(next), next],
				[x, top(z), z],
			],
			PANE,
			{ from: [z, 0] },
		);
	}
	for (const share of rows.slice(1, -1)) {
		const y = up(mid, share);
		const far = half * Math.sqrt(1 - ((y - spring) / rise) ** 2);
		board(
			shape,
			f,
			[x - 0.035, y - 0.05, mid - far],
			[x + 0.035, y + 0.05, mid + far],
			iron,
		);
	}
	if (!clock || s > 0) return;
	// A clock that all who wait see.
	const r = Math.min(0.85, (rise + spring - low) * 0.24);
	const place = within(f, [x + 0.12, low + r + 0.12, mid], Math.PI / 2);
	const round = Array.from({ length: 24 }, (_, k): P => {
		const a = ((k + 0.5) / 24) * 2 * Math.PI;
		return [Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1];
	});
	swept(
		shape,
		place,
		[
			[0, 0, -0.06],
			[0, 0, 0.1],
		],
		round,
		{ ...iron, tint: toned(vault.paint, 0.7) },
		{ ends: true },
	);
	dial(shape, place, r, 0.102, false, 10.15);
}
