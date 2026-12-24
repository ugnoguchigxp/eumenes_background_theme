import { randomOf } from "../random";
import type { V } from "../vector";
import { EARTHEN, lattice, tube, works, type Works } from "../works/shape";
import { joiner, type Of } from "./joiner";
import { court, type Place, veranda } from "./kinds";
import { STEP } from "./models";
import { openBays, roomOf } from "./rooms";

/** The posts stand so far in from the boards' edge; behind the boards is the room, shut off with paper. */
const INSET = 0.22;
/** The eaves' rafters: so far apart, and how much they rise for each metre inwards. */
const RAFTERS = 0.46;
const RISE = (veranda.ceiling - veranda.eaves) / (veranda.wide + veranda.over);
/** Where the posts stand along the veranda. */
export const posts = () => {
	const many = Math.floor(court.wide / 2 / veranda.bay) + 1;
	return Array.from(
		{ length: many * 2 },
		(_, k) => (k - many + 0.5) * veranda.bay,
	).filter((right) => Math.abs(right) < court.wide / 2 + veranda.past);
};

/** Where its doors stand, behind the inner posts. */
export const DOORS = -veranda.wide - 0.08;
/** The bays, from post to post, and whether their doors stand open. */
export function baysOf(seed: number) {
	const all = posts();
	return openBays(all.length - 1, seed).map((open, k) => ({
		from: all[k]!,
		to: all[k + 1]!,
		open,
	}));
}

/** The veranda: boards along it, posts, the beam they bear and the rafters over that, and sliding doors of paper behind. */
export function verandaOf(place: Place, seed: number): Works {
	const out = works();
	const { put } = joiner(out, place);
	const random = randomOf(seed, 409);
	const { wide, up, over, eaves, beam: under } = veranda;
	const end = court.wide / 2 + veranda.past;

	put([-end, up - 0.02, -wide / 2], [end, up - 0.02, -wide / 2], [0.04, wide], {
		stuff: "floor",
	});
	put([-end, up - 0.16, -0.12], [end, up - 0.16, -0.12], [0.2, 0.1], {
		stuff: "polished",
		shade: 0.8,
		seed: 5,
	});

	const inner = DOORS;
	const roofAt = (away: number) => eaves + (over - away) * RISE;
	for (const right of posts()) {
		for (const away of [-INSET, inner])
			put(
				[right, -0.05, away],
				[right, under + 0.02, away],
				[0.15, 0.15],
				{ stuff: "polished", shade: 1.05, seed: Math.floor(random() * 90) },
				[0, 0, 1],
			);
		// A flat stone under each, a block on its head, and a beam that ties it to the house.
		put(
			[right - 0.2, 0.02, -INSET],
			[right + 0.2, 0.02, -INSET],
			[0.12, 0.38],
			{ stuff: "dressed", shade: 0.9, seed: 3 },
		);
		put(
			[right - 0.32, under + 0.305, -INSET],
			[right + 0.32, under + 0.305, -INSET],
			[0.11, 0.15],
			{ stuff: "polished", shade: 1, seed: 17 },
		);
		put(
			[right, under + 0.12, inner],
			[right, under + 0.12, -INSET],
			[0.2, 0.13],
			{ stuff: "polished", shade: 0.92, seed: 9 },
		);
	}
	// The beam along the posts' heads, and over it, on the blocks, the one that the rafters lie on.
	for (const away of [-INSET, inner]) {
		put([-end, under + 0.13, away], [end, under + 0.13, away], [0.26, 0.17], {
			stuff: "polished",
			shade: 0.95,
			seed: 12,
		});
		const top = roofAt(away) + 0.006;
		const tall = away === inner ? 0.12 : top - under - 0.35;
		put(
			[-end, top - tall / 2, away],
			[end, top - tall / 2, away],
			[tall, 0.14],
			{
				stuff: "polished",
				shade: 0.98,
				seed: 14,
			},
		);
	}
	// (One lies over the middle, however wide the court is.)
	const many = 2 * Math.floor(end / RAFTERS);
	for (let k = 0; k <= many; k++) {
		const right = (k - many / 2) * RAFTERS;
		put(
			[right, roofAt(over) + 0.035, over],
			[right, roofAt(inner) + 0.035, inner],
			[0.07, 0.055],
			{ stuff: "polished", shade: 1, seed: k % 40 },
		);
	}
	put(
		[0, roofAt(over) + 0.085, over + 0.02],
		[0, roofAt(inner - 0.1) + 0.085, inner - 0.1],
		[0.025, 2 * end],
		{ stuff: "polished", shade: 0.9, seed: 21 },
	);
	put(
		[-end, roofAt(over) + 0.05, over + 0.05],
		[end, roofAt(over) + 0.05, over + 0.05],
		[0.12, 0.05],
		{ stuff: "plank", shade: 0.6, seed: 30 },
	);
	// What lies on it: the tiles' edge is all that one sees from below.
	put(
		[0, roofAt(over) + 0.13, over],
		[0, roofAt(inner - 0.1) + 0.13, inner - 0.1],
		[0.06, 2 * end - 0.01],
		{ stuff: "tile", shade: 0.9, seed: 2 },
	);
	put(
		[-end, roofAt(over) + 0.15, over + 0.06],
		[end, roofAt(over) + 0.15, over + 0.06],
		[0.08, 0.1],
		{ stuff: "tile", shade: 0.9, seed: 1 },
	);

	// (The wall goes on up to the roof's boards: no sun comes in over it.)
	doors(out, place, inner, roofAt(inner) + 0.08, seed);
	return out;
}

/**
 * Four sliding doors to a bay: paper on its lattice above, a board below; over them a wall of plaster. Where the two in
 * the middle stand open a room lies behind them (./rooms.ts).
 */
function doors(
	out: Works,
	place: Place,
	away: number,
	top: number,
	seed: number,
) {
	const { put } = joiner(out, place);
	const { up, bay } = veranda;
	/** A door's foot to its rail, and that to its top: six of the lattice's bars apart. */
	const sill = 0.42;
	const wood: Of = { stuff: "polished", shade: 1.15, seed: 7 };
	const high = up + sill + 6 * lattice.high;
	const all = posts();
	const from = all[0]!;
	const to = all.at(-1)!;
	put([from, high + 0.05, away], [to, high + 0.05, away], [0.1, 0.12], {
		...wood,
		shade: 0.95,
	});
	put(
		[from, (high + 0.1 + top) / 2, away],
		[to, (high + 0.1 + top) / 2, away],
		[top - high - 0.1, 0.04],
		{ stuff: "plaster", shade: 0.9, seed: 1 },
	);
	// The sill they slide on, the floor going on behind it.
	put(
		[from, up - 0.015, away - 0.13],
		[to, up - 0.015, away - 0.13],
		[0.07, 0.44],
		{ ...wood, shade: 0.9 },
	);
	const own = (bay - 0.15) / 4;
	for (const [n, room] of baysOf(seed).entries()) {
		const { from: post, open } = room;
		if (open) roomOf(out, place, room, { away, high, seed: seed + n });
		// (The dim room behind shut doors: no daylight comes in between two of them.)
		else
			put(
				[post + 0.01, (up + high) / 2, away - 0.3],
				[post + bay - 0.01, (up + high) / 2, away - 0.3],
				[high - up + 0.2, 0.02],
				{ ...wood, shade: 0.3 },
			);
		for (let k = 0; k < 4; k++) {
			const slid = !open ? 0 : k === 1 ? -own : k === 2 ? own : 0;
			const a = post + 0.075 + k * own + slid;
			const b = a + own;
			// (By turns before and behind: they slide past one another.)
			const at = away + (k === 1 || k === 2 ? 0.045 : 0);
			const [low, rail] = [up + 0.02, up + sill];
			/** From stile to stile, and `into` metres on into them: each kind of part its own. */
			const across = (h: number, off: number, into: number) =>
				[
					[a + 0.032 - into, h, at + off],
					[b - 0.032 + into, h, at + off],
				] as const;
			put(
				...across((rail + high) / 2, -0.004, 0.006),
				[high - rail - 0.02, 0.003],
				{ stuff: "paper", seed: k },
			);
			put(...across((low + rail) / 2, 0, 0.009), [rail - low - 0.02, 0.012], {
				...wood,
				shade: 1,
			});
			for (const side of [a + 0.017, b - 0.017])
				put([side, low, at], [side, high, at], [0.034, 0.03], wood, [0, 0, 1]);
			for (const h of [low + 0.022, rail, high - 0.022])
				put(...across(h, 0, 0.015), [0.036, 0.028], wood);
		}
	}
}

/** The wall round the court: how high its earth is, how thick at the foot and at the top, and its tiles' slope. */
const wall = {
	high: EARTHEN,
	foot: 0.62,
	top: 0.46,
	over: 0.24,
	rise: 0.36,
} as const;
/** Between two rows of round tiles, and how thick those are. */
const ROWS = 0.27;

/** Stones cut 0.9 to 1.4 m long and laid end to end: their ends, from `from` to `to`. */
function lengths(from: number, to: number, seed: number) {
	const all: (readonly [number, number])[] = [];
	let at = from;
	for (let k = 0; at < to - 1e-6; k++) {
		const next = at + 0.9 + 0.5 * Math.abs(Math.sin(k * 2.4 + seed * 1.7));
		// (No stump is left over at the end.)
		const end = next > to - 0.5 ? to : next;
		all.push([at + 0.003, end - 0.003]);
		at = end;
	}
	return all;
}

/**
 * A wall of earth under tiles, from `a` to `b` of the court, each `right` and `away`. `ends`: one sees its end at `a`.
 * `sunk`: all of it so much lower, for one that runs into another; `white`: plastered.
 */
export function wallOf(
	out: Works,
	place: Place,
	a: readonly [number, number],
	b: readonly [number, number],
	seed: number,
	{
		ends = false,
		sunk = 0,
		white = false,
	}: { ends?: boolean; sunk?: number; white?: boolean } = {},
) {
	const { put, way } = joiner(out, place);
	const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
	const along = [(b[0] - a[0]) / long, (b[1] - a[1]) / long] as const;
	/** So far along it, up, and out to its right side. */
	const at = (l: number, h: number, w: number): V => [
		a[0] + along[0] * l - along[1] * w,
		h - sunk,
		a[1] + along[1] * l + along[0] * w,
	];
	const { high, foot, top, over, rise } = wall;
	for (const [k, [from, to]] of lengths(0, long, seed).entries())
		put(at(from, 0.09, 0), at(to, 0.09, 0), [0.34, foot + 0.12], {
			stuff: "dressed",
			shade: 0.86 + 0.09 * Math.sin(k * 5.1 + seed),
			seed: k + seed,
		});
	// Its two faces lean in to each other.
	const lean = (foot - top) / 2 / high;
	for (const side of [-1, 1]) {
		const w = side * (foot + top) * 0.25;
		put(
			at(0, 0.2 + high / 2, w - side * 0.1),
			at(long, 0.2 + high / 2, w - side * 0.1),
			[high, 0.2],
			white
				? { stuff: "plaster", shade: 0.95, seed: 1 }
				: { stuff: "earthen", seed: seed + side },
			[side * along[1] * lean, 1, -side * along[0] * lean],
		);
	}
	const eaves = 0.2 + high + 0.06;
	const ridge = eaves + rise;
	const half = top / 2 + over;
	/** Where the roof ends: past the wall's own end, if that is seen. */
	const start = ends ? -0.14 : -0.05;
	if (ends) {
		// A frame of wood closes it, and boards the gable, step by step under the tiles' slope.
		put(
			at(-0.035, 0.26, 0),
			at(-0.035, eaves - 0.1, 0),
			[0.07, foot + 0.03],
			{ stuff: "plank", shade: 0.7, seed },
			[along[0], 0, along[1]],
		);
		for (const [low, tall] of [
			[0, 0.12],
			[0.12, 0.11],
			[0.23, 0.09],
		] as const)
			put(
				at(-0.05, eaves + low + tall / 2, 0),
				at(0.02, eaves + low + tall / 2, 0),
				[tall, 2 * half * (1 - (low + tall) / rise) - 0.02],
				{ stuff: "plank", shade: 0.6, seed },
			);
	}
	put(
		at(start + 0.04, eaves - 0.05, 0),
		at(long + 0.05, eaves - 0.05, 0),
		[0.1, top + 0.18],
		{ stuff: "plank", shade: 0.75, seed },
	);
	for (const side of [-1, 1]) {
		const slope = Math.hypot(half, rise);
		const up: V = [
			-along[1] * side * (rise / slope),
			half / slope,
			along[0] * side * (rise / slope),
		];
		// (They meet under the ridge: neither ends just where the other does.)
		const past = 0.002 * side;
		put(
			at(start - past, (eaves + ridge) / 2, (side * half) / 2),
			at(long + past, (eaves + ridge) / 2, (side * half) / 2),
			[0.05, slope],
			{ stuff: "tile", shade: 0.8, seed: seed + 3 },
			up,
		);
		// The flat tiles turn down at the eaves.
		put(
			at(start - past - 0.008, eaves - 0.028, side * (half + 0.012)),
			at(long + past + 0.008, eaves - 0.028, side * (half + 0.012)),
			[0.062, 0.026],
			{ stuff: "tile", shade: 0.92, seed: seed + 9 },
		);
		const normal = way(...up);
		const many = Math.floor((long - start - 0.12) / ROWS);
		for (let k = 0; k <= many; k++) {
			const l =
				start + 0.06 + (long - start - 0.12 - many * ROWS) / 2 + k * ROWS;
			const lift = (p: V): V => [
				p[0] + normal[0] * 0.03,
				p[1] + normal[1] * 0.03,
				p[2] + normal[2] * 0.03,
			];
			tube(
				out,
				[
					[lift(place(...at(l, eaves - 0.01, side * (half + 0.02)))), 0.062],
					[lift(place(...at(l, ridge, 0))), 0.062],
				],
				{ stuff: "tile", shade: 1.05, seed: k % 37, sides: 8 },
			);
		}
	}
	// Flat tiles along the ridge, one on the other, every other one drawn in, and round ones over them.
	for (const [k, wide] of [0.27, 0.22, 0.24, 0.19].entries())
		put(
			at(start - 0.01 * (k % 2 ? 0 : 1), ridge + 0.034 + 0.036 * k, 0),
			at(long + 0.06, ridge + 0.034 + 0.036 * k, 0),
			[0.036, wide],
			{ stuff: "tile", shade: k % 2 ? 0.72 : 0.95, seed: seed + 5 + k },
		);
	tube(
		out,
		[
			[place(...at(start - 0.03, ridge + 0.2, 0)), 0.075],
			[place(...at(long + 0.08, ridge + 0.2, 0)), 0.075],
		],
		{ stuff: "tile", shade: 1, seed: 6, sides: 9 },
	);
}

/** Walls that close the court in at the back and on both sides, and the kerbs of its channels. */
export function wallsOf(place: Place, white = false): Works {
	const out = works();
	const { wide, deep } = court;
	const side = wide / 2 + 0.36;
	const back = deep + 0.33;
	wallOf(out, place, [-side - 0.36, back], [side + 0.36, back], 2, { white });
	// (Those at the sides run into it: under one roof with it there is no way out between them.)
	const into = { ends: true, sunk: 0.006, white };
	wallOf(out, place, [-side, 0.4], [-side, back], 11, into);
	wallOf(out, place, [side, 0.4], [side, back], 23, into);
	kerbsOf(out, place);
	return out;
}
/**
 * The kerbs of the channels under the eaves and along the court's sand. `sides`: how far away those go at its left and
 * its right end, where the sand does not lie all the way back; then there is none along its back either.
 */
export function kerbsOf(
	out: Works,
	place: Place,
	sides?: readonly [number, number],
) {
	const { put } = joiner(out, place);
	const { wide, sand, side: aside, drain, kerb } = court;
	let row = 0;
	/** Kerbstones from `from` to `to` along `right`, or along `away` at that `right`. */
	const kerbs = (at: number, from: number, to: number, down = false) => {
		row += 7;
		for (const [k, [a, b]] of lengths(from, to, row).entries())
			put(
				// (They go deep: at the court's ends the ground falls away from them.)
				down ? [at, -0.14, a] : [a, -0.14, at],
				down ? [at, -0.14, b] : [b, -0.14, at],
				[0.36, kerb],
				{
					stuff: "dressed",
					shade: 0.95 + 0.08 * Math.sin(k * 5.1 + row),
					seed: (k + row) % 40,
				},
			);
	};
	// (The stone one steps down on stands in the first one's place.)
	const step = STEP.wide / 2 + 0.03;
	const [near, far] = [drain[0] - kerb / 2, sand[0] - 0.07];
	kerbs(near, -wide / 2, -step);
	kerbs(near, step, wide / 2);
	kerbs(far, -wide / 2, wide / 2);
	// One across either end of the channel under the eaves: the bank beside it would run into it.
	for (const one of [-1, 1])
		kerbs(
			one * (wide / 2 + kerb / 2 + 0.003),
			near - kerb / 2,
			far + kerb / 2,
			true,
		);
	const rim = sand[1] + kerb / 2;
	if (!sides) kerbs(rim, -aside - kerb, aside + kerb);
	for (const [k, one] of [-1, 1].entries())
		kerbs(
			one * (aside + kerb / 2),
			far + kerb / 2 + 0.004,
			sides ? sides[k]! : sand[1] - 0.004,
			true,
		);
}
