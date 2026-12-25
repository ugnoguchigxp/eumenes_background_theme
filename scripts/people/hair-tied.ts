/** Hair tied up: drawn close over the head, to a knot, a tail or braids; and locs. */
import type { Hairdo } from "./hair";
import { grown, height, tight } from "./hair-cuts";
import { drawn, frayed } from "./hair-drawn";
import { sheeted } from "./hair-sheets";
import { evened, offEars, run, through, turned, waved } from "./hair-flow";
import {
	add,
	cross,
	dirOf,
	mix,
	type P,
	downOf,
	roundOf,
	type Skull,
	smooth,
	sub,
	unit,
} from "./hair-head";
import { outward, type Solids } from "./hair-mesh";
import { spread } from "./hair-curls";

type Dice = () => number;

/** The head's hair drawn to one place, with flat locks from the hairline to show which way. */
function capped(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	to: [number, number],
	next: Dice,
	lift = 0,
	/** How much further it stands off over the ears. */
	loose = 0,
) {
	const cut: typeof tight = { ...tight, fine: [72, 18], peak: true };
	const [top, front, side, back] = tight.lift.map((v) => v + lift) as [
		number,
		number,
		number,
		number,
	];
	cut.lift = [top, front, side + loose, back + loose * 0.4];
	grown(solids, skull, how, cut, next);
	const tie = dirOf(...to);
	/** Just over the cap, which bulges at the sides. */
	const off = (d: P) => {
		const side = Math.max(
			smooth(0.05, 0.5, Math.abs(d[0])),
			0.5 * smooth(0, -0.5, d[2]),
		);
		return (cut.lift[0] + 1.6 + loose * side) / 1000;
	};
	for (let k = 0; k < 28; k++) {
		const round = (k / 28) * 360 - 173 + next() * 7;
		// Down from the top until the hair ends, which is no straight line.
		const past = 2 - 7 * next();
		let edge = 0;
		while (edge < 140 && skull.within(dirOf(edge + 2, round), how) > past)
			edge += 2;
		const from = dirOf(edge, round);
		const path = Array.from({ length: 11 }, (_, i) => {
			const d = turned(from, tie, i / 11);
			return skull.at(d, off(d) * (0.45 + 0.55 * smooth(0, 1.6, i)));
		});
		solids.lock(path, {
			wide: 0.024,
			thick: 0.006,
			root: 0.25,
			full: 3,
			strip: k,
			line: 0.2,
		});
	}
	// Short hair at the temples and over the brow that no band holds.
	if (how.bald === "none")
		for (const [round, long, turn] of [
			[-52, 15, -9],
			[-31, 9, -8],
			[-12, 7, 7],
			[9, 10, 9],
			[36, 8, 8],
			[55, 14, 9],
		] as const) {
			const at = round + (next() - 0.5) * 9;
			let edge = 20;
			while (edge < 110 && skull.within(dirOf(edge + 2, at), how) > 0)
				edge += 2;
			solids.lock(
				[-7, -1, long * 0.5, long].map((down, i) =>
					skull.at(
						dirOf(edge + down, at + (turn * i * i) / 9),
						[0.006, 0.006, 0.0045, 0.002][i]!,
					),
				),
				{ wide: 0.0055, thick: 0.0024, root: 0.5, strip: 1, line: 0.25 },
			);
		}
}

/** Fine hairs that no band holds: down before the ears, and one or two over the brow. */
function strays(solids: Solids, skull: Skull, how: Hairdo, next: Dice) {
	if (how.bald !== "none") return;
	const s = how.part < 0 ? 1 : -1;
	for (const [round, long, bend, wide] of [
		[60, 52, 9, 0.0046],
		[67, 38, -7, 0.0034],
		[53, 30, 13, 0.003],
		[-61, 47, -9, 0.0046],
		[-68, 34, 6, 0.0034],
		[-55, 27, -12, 0.003],
		[s * 13, 33, s * 17, 0.0042],
		[s * 19, 25, s * 21, 0.003],
	] as const) {
		const at = round + (next() - 0.5) * 5;
		let edge = 20;
		while (edge < 110 && skull.within(dirOf(edge + 2, at), how) > 1) edge += 2;
		if (skull.hidden?.(dirOf(edge - 3, at))) continue;
		const far = long * (0.85 + 0.35 * next());
		const path = Array.from({ length: 9 }, (_, i) => {
			const t = i / 8;
			// Out from the middle in one sweep, and those before the ears back in at their ends.
			const aside = bend * (t ** 1.4 - (long > 33 ? 0.9 * t ** 4 : 0));
			return offEars(
				skull,
				skull.at(
					dirOf(edge - 5 + (far + 5) * t, at + aside),
					0.004 + 0.005 * Math.sin(t * Math.PI) - 0.002 * t,
				),
			);
		});
		solids.lock(path, {
			wide,
			thick: wide * 0.5,
			root: 0.5,
			full: 1.5,
			strip: 1,
			line: 0.55,
			slim: true,
		});
	}
}

/** A ball of wound hair: a round body with locks turned about it. */
function knot(
	solids: Solids,
	skull: Skull,
	to: [number, number],
	size: number,
	next: Dice,
) {
	const d = dirOf(...to);
	const middle = skull.at(d, size * 0.55);
	const side = unit(cross(d, [0, 1, 0.001]));
	const up = cross(side, d);
	const on = (a: number, b: number, far: number): P =>
		add(
			add(
				add(middle, side, Math.cos(a) * Math.cos(b) * far),
				up,
				Math.sin(a) * Math.cos(b) * far,
			),
			d,
			Math.sin(b) * far * 0.85,
		);
	const ring = 14;
	const rows = 9;
	const points: P[] = [];
	const uvs: number[] = [];
	for (let j = 0; j < rows; j++)
		for (let i = 0; i <= ring; i++) {
			const b = (j / (rows - 1)) * Math.PI - Math.PI / 2;
			points.push(on((i / ring) * 2 * Math.PI, b, size * 0.92));
			uvs.push(0.3 + (0.6 * i) / ring, 0.1 + (0.2 * j) / rows);
		}
	const faces: number[] = [];
	for (let j = 0; j + 1 < rows; j++)
		for (let i = 0; i < ring; i++) {
			const a = j * (ring + 1) + i;
			faces.push(a, a + ring + 1, a + 1, a + 1, a + ring + 1, a + ring + 2);
		}
	solids.plain(
		points,
		faces,
		uvs,
		points.map(() => 1),
	);
	for (let k = 0; k < 6; k++) {
		const from = (k / 6) * 2 * Math.PI + next();
		const path = Array.from({ length: 10 }, (_, i) => {
			const t = i / 9;
			return on(from + t * 3.4, mix(-0.5, 1.35, t), size * 0.95);
		});
		solids.lock(path, {
			wide: size * 0.8,
			thick: size * 0.16,
			root: 0.3,
			strip: k,
			line: 0.6,
		});
	}
}

/** The band a tail or a braid is held by. */
function band(solids: Solids, at: P, along: P, wide: number) {
	const side = unit(cross(along, [0.3, 0.2, 1]));
	const over = cross(along, side);
	const ring = 10;
	const points: P[] = [];
	for (const [t, far] of [
		[-0.008, 0.8],
		[-0.006, 1.08],
		[0.006, 1.08],
		[0.008, 0.8],
	] as const)
		for (let i = 0; i <= ring; i++) {
			const a = (i / ring) * 2 * Math.PI;
			points.push(
				add(
					add(add(at, along, t), side, Math.cos(a) * wide * far),
					over,
					Math.sin(a) * wide * far,
				),
			);
		}
	const faces: number[] = [];
	for (let j = 0; j < 3; j++)
		for (let i = 0; i < ring; i++) {
			const a = j * (ring + 1) + i;
			faces.push(a, a + 1, a + ring + 1, a + 1, a + ring + 2, a + ring + 1);
		}
	solids.plain(
		points,
		faces,
		points.flatMap(() => [0.3, 0.02]),
		points.map(() => 0.8),
	);
}

function tail(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	next: Dice,
	to: [number, number],
) {
	capped(solids, skull, how, to, next, 5);
	const d = dirOf(...to);
	const tie = skull.at(d, 0.03);
	band(solids, tie, d, 0.024);
	const end = height(skull, "shoulder") - 0.02 - how.long * 0.12;
	if (how.bald === "none") drawn(solids, skull, how, "pulled", next);
	const full = 1 + 0.35 * how.full;
	const lean = how.part < 0 ? -1 : 1;
	const hang = through(
		skull,
		[
			tie,
			add(tie, [lean * 0.036, 0.034, -0.03]),
			add(tie, [lean * 0.09, 0.004, -0.06]),
			[lean * 0.142, mix(tie[1], end, 0.5), skull.c[2] - 0.08],
			[lean * 0.126, mix(tie[1], end, 0.8), skull.c[2] - 0.08],
			[lean * 0.14, end + 0.03, skull.c[2] - 0.08],
		],
		22,
	).map((p) => skull.clear(p, false, 0.02));
	solids.lock(waved(skull, hang, 0.008, 0.3, 2), {
		wide: 0.03 * full,
		thick: 0.026 * full,
		root: 0.35,
		full: 1.6,
		line: 0.7,
	});
	for (let k = 0; k < 9; k++) {
		const a = k * 2.4;
		const r = (k < 3 ? 0.006 : 0.013) * full;
		const [sx, sz] = [Math.cos(a) * r, Math.sin(a) * r];
		const low = end + (0.02 + next() * 0.07) * (k % 4);
		const places: P[] = [
			add(tie, d, -0.004),
			add(tie, [sx + lean * 0.036, 0.04 + sz, -0.03]),
			add(tie, [sx * 1.6 + lean * 0.09, 0.01 + sz, -0.06 - Math.abs(sz)]),
			[sx * 1.8 + lean * 0.142, mix(tie[1], low, 0.5), skull.c[2] - 0.08 + sz],
			[sx * 1.8 + lean * 0.128, mix(tie[1], low, 0.8), skull.c[2] - 0.08 + sz],
			[
				sx * 2.4 + lean * 0.15 + (next() - 0.5) * 0.05,
				low,
				skull.c[2] - 0.07 + sz,
			],
		];
		// The ends part a little.
		const last = places.length - 1;
		places[last] = add(places[last]!, [((k % 3) - 1) * 0.022, 0, 0]);
		const path = through(skull, places, 20).map((p) =>
			skull.clear(p, false, 0.016),
		);
		const wide = (0.02 + 0.008 * next()) * full;
		const lies = waved(skull, path, 0.01, 0.26, 2 + k * 0.5);
		solids.lock(lies, {
			wide,
			thick: 0.013 * full,
			root: 0.45,
			full: 1.8,
			strip: k,
			line: 0.55,
		});
		// Only what is seen: the rest lies within the tail.
		if (k > 2 && to[0] < 60) frayed(solids, skull, lies, wide, k, next);
	}
	strays(solids, skull, how, next);
}

/** A braid along a path: pointed lumps crossing from either side in turn, a band, and a tuft. */
function braid(
	solids: Solids,
	skull: Skull,
	path: P[],
	wide: number,
	next: Dice,
) {
	let long = 0;
	for (let i = 1; i < path.length; i++)
		long += Math.hypot(...sub(path[i]!, path[i - 1]!));
	const step = wide * 0.62;
	const count = Math.max(4, Math.round((long - 0.05) / step));
	const fine = evened(path, count * 4 + 14);
	const at = (i: number) => fine[Math.min(fine.length - 1, Math.max(0, i))]!;
	const frame = (i: number) => {
		const along = unit(sub(at(i + 1), at(i - 1)));
		const out = outward(skull, at(i));
		return [unit(cross(out, along)), out] as const;
	};
	const slim = (k: number) => 1 - (0.3 * k) / count;
	// A core, so that nothing is seen through.
	solids.lock(evened(fine.slice(0, count * 4 + 3), count + 3), {
		wide: wide * 0.6,
		thick: wide * 0.4,
		full: 8,
		line: 0.5,
	});
	for (let k = 0; k < count; k++) {
		const i = k * 4;
		const thin = slim(k);
		const s = k % 2 ? 1 : -1;
		const lump = [0, 2, 5, 9].map((o, n) => {
			const [side, out] = frame(i + o);
			return add(
				add(at(i + o), side, s * wide * thin * [0.42, 0.4, 0.12, -0.2][n]!),
				out,
				wide * [0, 0.2, 0.34, 0.1][n]!,
			);
		});
		solids.lock(through(skull, lump, 8, 0.002), {
			wide: wide * thin * 0.8,
			thick: wide * thin * 0.56,
			root: 0.35,
			full: 2.6,
			strip: k,
			line: 0.8,
		});
	}
	const end = count * 4 + 3;
	const along = unit(sub(at(end + 3), at(end - 1)));
	band(solids, at(end), along, wide * 0.24);
	for (let k = 0; k < 5; k++) {
		const [side, out] = frame(end);
		const tip = add(
			add(
				add(at(end), along, 0.05 + 0.02 * next()),
				side,
				(k - 2) * wide * 0.2,
			),
			out,
			(next() - 0.5) * wide * 0.3,
		);
		solids.lock([at(end), add(at(end + 4), side, (k - 2) * wide * 0.2), tip], {
			wide: wide * 0.36,
			thick: wide * 0.18,
			root: 0.35,
			strip: k,
			line: 0.7,
		});
	}
}

/** From behind an ear over the shoulder and down the front of the chest. */
function braided(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	s: number,
	wide: number,
) {
	const low = height(skull, "chest") - 0.03 - how.long * 0.11;
	const ear = skull.ear;
	const neck = skull.chin - 0.035;
	const places: P[] = [
		skull.at(dirOf(100, s * 128), 0.004),
		[s * (ear.x - 0.006), skull.chin + 0.006, ear.z - 0.028],
		skull.clear([s * 0.078, neck, skull.c[2] - 0.005], true, 0.018),
		skull.clear([s * 0.092, (neck + low) / 2, skull.c[2]], true, 0.022),
		skull.clear([s * 0.085, low, skull.c[2]], true, 0.024),
	];
	const thick = wide * (1 + 0.3 * how.full);
	const path = evened(through(skull, places, 40), 40).map((p) =>
		skull.clear(offEars(skull, p), p[1] < skull.chin - 0.01, thick * 0.55),
	);
	braid(solids, skull, path, thick, () => 0.5);
}

export const tied: Record<
	string,
	(solids: Solids, skull: Skull, how: Hairdo, next: Dice) => void
> = {
	bun(solids, skull, how, next) {
		const to: [number, number] = [38, 180];
		capped(solids, skull, how, to, next, 3, 2 + 9 * how.full);
		knot(
			solids,
			skull,
			to,
			0.038 * (1 + 0.3 * how.full + 0.2 * how.long) * skull.big,
			next,
		);
		if (how.bald === "none") drawn(solids, skull, how, "wisps", next);
		strays(solids, skull, how, next);
	},
	looseBun(solids, skull, how, next) {
		const to: [number, number] = [84, 180];
		capped(solids, skull, how, to, next, 5, 3 + 9 * how.full);
		knot(solids, skull, to, 0.034 * (1 + 0.3 * how.full), next);
		if (how.bald === "none") drawn(solids, skull, how, "loose", next);
		strays(solids, skull, how, next);
	},
	slick(solids, skull, how, next) {
		const to: [number, number] = [112, 180];
		capped(solids, skull, how, to, next, -1);
		knot(solids, skull, to, 0.028 * (1 + 0.3 * how.full), next);
	},
	ponytail(solids, skull, how, next) {
		tail(solids, skull, how, next, [34, 180]);
	},
	lowTail(solids, skull, how, next) {
		tail(solids, skull, how, next, [96, 180]);
	},
	pigtails(solids, skull, how, next) {
		capped(solids, skull, how, [112, 180], next, 3);
		for (const s of [1, -1]) braided(solids, skull, how, s, 0.044);
		if (how.bald === "none") sheeted(solids, skull, how, "centre", next);
		strays(solids, skull, how, next);
	},
	braid(solids, skull, how, next) {
		const s = how.part < 0 ? -1 : 1;
		capped(solids, skull, how, [105, s * 140], next, 4, 2 + 7 * how.full);
		braided(solids, skull, how, s, 0.052);
		if (how.bald === "none") sheeted(solids, skull, how, "centre", next);
		strays(solids, skull, how, next);
	},
	shortLocs(solids, skull, how, next) {
		locs(solids, skull, how, next, "short");
	},
	twists(solids, skull, how, next) {
		locs(solids, skull, how, next, "twists");
	},
	longLocs(solids, skull, how, next) {
		locs(solids, skull, how, next, "long");
	},
};

/** Many thin round locks, each from its own place on the scalp. */
function locs(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	next: Dice,
	kind: "short" | "twists" | "long",
) {
	const long = kind === "long";
	const twists = kind === "twists";
	grown(
		solids,
		skull,
		how,
		{
			...tight,
			lift: [7, 5, 5, 5],
			past: [0, 0, long ? 4 : 18],
			fine: [64, 14],
		},
		next,
	);
	// Those before the ears are laid out by hand.
	const roots = spread(long ? 300 : twists ? 330 : 150, next()).filter(
		(d) =>
			skull.within(d, how) > 7 && (long || (d[2] < 0.1 && !skull.hidden?.(d))),
	);
	drawn(solids, skull, how, long ? "ropes" : twists ? "twists" : "locs", next);
	const full = 1 + 0.3 * how.full;
	const parting = how.part * 0.3 + 0.12;
	for (const [k, d] of roots.entries()) {
		// Ropes are parted: none grows on the line from the brow to the crown.
		if (long && d[1] > 0.6 && d[2] > -0.2 && Math.abs(d[0] - parting) < 0.07)
			continue;
		const round = roundOf(d);
		const thick = (long ? 0.0135 : 0.0125) * full * (0.8 + 0.4 * next());
		let path: P[];
		if (long) {
			// Those over the brow are laid aside, so that the face is free.
			const aside =
				Math.abs(round) < 85
					? (d[0] < parting ? -1 : 1) * (80 + next() * 32)
					: round;
			const low =
				height(skull, Math.abs(aside) < 100 ? "shoulder" : "chest") -
				how.long * 0.1 +
				(next() - 0.5) * 0.2;
			const off = 0.004 + 0.022 * next();
			const top = downOf(d);
			path = run(
				skull,
				how,
				{
					root: d,
					round: aside,
					past: Number.POSITIVE_INFINITY,
					hem: low,
					via: dirOf(55, aside),
					flare: 0.055 * next() - 0.012,
					// Close over the crown, where one that stood off would show what is behind.
					lift: (down) =>
						0.0095 +
						off * smooth(Math.max(60, top), Math.max(60, top) + 40, down),
				},
				18,
			);
		} else {
			const root = skull.at(d, -0.004);
			// Twists are short enough to stand; locs fall over by their weight.
			const [stands, falls] = twists ? [0.72, 0.3] : [0.34, 0.78];
			const reach =
				(twists ? 0.036 + 0.014 * next() : 0.07 + 0.045 * next()) *
				(1 + 0.5 * how.long);
			const loose = twists ? 0.022 : 0.05;
			const aside: P = [
				(next() - 0.5) * loose,
				0,
				(next() - 0.5) * loose * 0.7,
			];
			const tip = add(
				add(root, d, reach * stands),
				add(aside, [d[0] * (twists ? 0.016 : 0.05), -reach * falls, 0.008]),
			);
			const bend = add(add(root, d, reach * 0.4), aside, 0.2);
			path = through(skull, [root, bend, tip], twists ? 7 : 9, 0.008);
		}
		solids.lock(path, {
			wide: thick,
			thick: thick * 0.9,
			root: 0.45,
			// Twists end round, not in a point.
			full: long ? 5 : twists ? 8 : 2.6,
			strip: k,
			line: long ? 0.85 : 0.6,
			slim: long,
			knots: long ? 0.3 : 0.08,
		});
	}
}
