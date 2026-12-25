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
		[62, 44, 5, 0.0085],
		[67, 38, -7, 0.0034],
		[-63, 40, -5, 0.0085],
		[-68, 34, 6, 0.0034],
		[s * 13, 33, s * 17, 0.0042],
	] as const) {
		const at = round + (next() - 0.5) * 5;
		let edge = 20;
		while (edge < 110 && skull.within(dirOf(edge + 2, at), how) > 1) edge += 2;
		if (skull.hidden?.(dirOf(edge - 3, at))) continue;
		const far = long * (0.85 + 0.35 * next());
		const path = Array.from({ length: 14 }, (_, i) => {
			const t = i / 13;
			// Out from the middle in one sweep, and those before the ears back in at their ends.
			const aside = bend * (t ** 1.4 - (long > 33 ? 1.1 * t ** 4 : 0));
			return offEars(
				skull,
				skull.at(
					dirOf(edge - 5 + (far + 5) * t, at + aside),
					0.004 +
						(long > 39 ? 0.007 : 0.005) * Math.sin(t * Math.PI) -
						0.002 * t,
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
	const tie = skull.at(d, 0.022);
	band(solids, tie, d, 0.024);
	const end = height(skull, "shoulder") - 0.02 - how.long * 0.12;
	if (how.bald === "none") drawn(solids, skull, how, "pulled", next);
	const full = 1 + 0.35 * how.full;
	const lean = how.part < 0 ? -1 : 1;
	const hang = through(
		skull,
		[
			tie,
			add(tie, [lean * 0.026, 0.026, -0.03]),
			add(tie, [lean * 0.074, 0.008, -0.056]),
			[lean * 0.122, mix(tie[1], end, 0.34), skull.c[2] - 0.08],
			[lean * 0.136, mix(tie[1], end, 0.62), skull.c[2] - 0.08],
			[lean * 0.112, mix(tie[1], end, 0.86), skull.c[2] - 0.08],
			[lean * 0.13, end + 0.03, skull.c[2] - 0.08],
		],
		34,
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
			add(tie, [sx + lean * 0.026, 0.032 + sz, -0.03]),
			add(tie, [sx * 1.6 + lean * 0.074, 0.012 + sz, -0.056 - Math.abs(sz)]),
			[sx * 1.8 + lean * 0.122, mix(tie[1], low, 0.34), skull.c[2] - 0.08 + sz],
			[sx * 2.2 + lean * 0.136, mix(tie[1], low, 0.62), skull.c[2] - 0.08 + sz],
			[sx * 1.8 + lean * 0.112, mix(tie[1], low, 0.86), skull.c[2] - 0.08 + sz],
			[
				sx * 2.4 + lean * 0.136 + (next() - 0.5) * 0.05,
				low,
				skull.c[2] - 0.07 + sz,
			],
		];
		// The ends part a little.
		const last = places.length - 1;
		places[last] = add(places[last]!, [((k % 3) - 1) * 0.022, 0, 0]);
		const path = evened(through(skull, places, 60), 34).map((p) =>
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

/**
 * A braid of three along a path, a band, and a tuft. Every strand swings from side to side and passes over the
 * middle on its way in, under it on its way out: only the ways in are seen, and only they are made.
 */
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
	/** From one way in to the next, from the other side: three strands, twice in a whole swing. */
	const count = Math.max(6, Math.round((long - 0.05) / (wide * 0.5)));
	const fine = evened(path, count * 4 + 14);
	const at = (i: number) => fine[Math.min(fine.length - 1, Math.max(0, i))]!;
	const between = (i: number) => {
		const low = Math.floor(i);
		return add(at(low), sub(at(low + 1), at(low)), i - low);
	};
	const frame = (i: number) => {
		const along = unit(sub(between(i + 3), between(i - 3)));
		const p = between(i);
		// On the breast it lies as flat as what is under it.
		const low = smooth(skull.chin + 0.03, skull.chin - 0.05, p[1]);
		const round = outward(skull, p);
		const out = unit([mix(round[0], 0, low), round[1], mix(round[2], 1, low)]);
		return [unit(cross(out, along)), out] as const;
	};
	const slim = (i: number) => 1 - (0.3 * i) / (count * 4);
	// A core, so that nothing is seen through.
	solids.lock(evened(fine.slice(0, count * 4 + 3), count + 3), {
		wide: wide * 0.6,
		thick: wide * 0.4,
		full: 8,
		line: 0.5,
	});
	for (let k = 0; k < count; k++) {
		const s = k % 2 ? 1 : -1;
		const lies = Array.from({ length: 10 }, (_, n) => {
			const swing = 0.34 + (0.84 * n) / 9;
			// Steeper than a true one, as braids are drawn: each is as broad as it is long.
			const i = (k + 3 * (swing - 0.5)) * 4;
			const [side, out] = frame(i);
			const much = wide * slim(Math.max(0, i));
			return add(
				add(between(i), side, s * much * 0.34 * Math.sin(swing * Math.PI)),
				out,
				much * (0.1 - 0.34 * Math.sin(2 * swing * Math.PI)),
			);
		});
		solids.lock(lies, {
			wide: wide * slim(k * 4) * 0.72,
			thick: wide * slim(k * 4) * 0.42,
			root: 0.6,
			full: 2.8,
			strip: k,
			line: 1,
		});
	}
	const end = count * 4 + 3;
	const along = unit(sub(at(end + 3), at(end - 1)));
	band(solids, at(end), along, wide * 0.24);
	for (let k = 0; k < 5; k++) {
		const [side, out] = frame(end);
		const tip = add(
			add(
				add(
					at(end),
					along,
					wide * (1.05 + 0.13 * ((k * 3) % 5) + 0.3 * next()),
				),
				side,
				(k - 2) * wide * 0.13,
			),
			out,
			(next() - 0.5) * wide * 0.3,
		);
		solids.lock([at(end), add(at(end + 4), side, (k - 2) * wide * 0.11), tip], {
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
	const { ear, chin } = skull;
	const thick = wide * (1 + 0.3 * how.full);
	const over = chin - 0.075;
	const places: P[] = [
		skull.at(dirOf(100, s * 128), 0.004),
		[s * (ear.x - 0.004), chin + 0.03, ear.z - 0.034],
		[s * (ear.x - 0.002), chin - 0.02, ear.z - 0.008],
		[s * 0.095, over, ear.z + 0.036],
		[s * 0.092, (over + low) / 2, ear.z + 0.05],
		[s * 0.085, low, ear.z + 0.06],
	];
	const falls = evened(through(skull, places, 60), 60).map((p) =>
		offEars(skull, p),
	);
	// What lies under it lifts it, and it does not follow every step of that.
	const lifts = falls.map(
		(p) => skull.clear(p, p[1] < chin - 0.03, thick * 0.5)[2] - p[2],
	);
	const path = falls.map((p, i): P => {
		let [sum, all] = [0, 0];
		for (let k = -7; k <= 7; k++) {
			const near = lifts.slice(Math.max(0, i + k - 3), Math.max(0, i + k + 4));
			sum += (8 - Math.abs(k)) * Math.max(0, ...near);
			all += 8 - Math.abs(k);
		}
		return [p[0], p[1], p[2] + sum / all];
	});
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
			lift: long || twists ? [7, 5, 5, 5] : [15, 17, 9, 6],
			past: [0, 0, long ? 4 : 18],
			fine: [64, 14],
		},
		next,
	);
	// Those before the ears are laid out by hand.
	const roots = spread(long ? 300 : twists ? 200 : 150, next()).filter(
		(d) =>
			skull.within(d, how) > 7 &&
			(long || (d[2] < (twists ? 0.1 : -0.25) && !skull.hidden?.(d))),
	);
	drawn(solids, skull, how, long ? "ropes" : twists ? "twists" : "locs", next);
	const full = 1 + 0.3 * how.full;
	const parting = how.part * 0.3 + 0.12;
	for (const [k, d] of roots.entries()) {
		// Ropes are parted: none grows on the line from the brow to the crown.
		if (long && d[1] > 0.6 && d[2] > -0.2 && Math.abs(d[0] - parting) < 0.07)
			continue;
		const round = roundOf(d);
		const thick = (long ? 0.0135 : 0.0165) * full * (0.8 + 0.4 * next());
		let path: P[];
		if (!twists) {
			// Those over the brow are laid aside, so that the face is free.
			const aside =
				Math.abs(round) < 85
					? (d[0] < parting ? -1 : 1) * (80 + next() * 32)
					: round;
			const low =
				height(
					skull,
					long ? (Math.abs(aside) < 100 ? "shoulder" : "chest") : "chin",
				) -
				how.long * (long ? 0.1 : 0.03) +
				(next() - 0.5) * (long ? 0.2 : 0.1);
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
					flare: long ? 0.055 * next() - 0.012 : 0.004 + 0.05 * next(),
					// Close over the crown, where one that stood off would show what is behind.
					lift: (down) =>
						0.0095 +
						off * smooth(Math.max(60, top), Math.max(60, top) + 40, down),
				},
				long ? 18 : 12,
			);
		} else {
			// Short ones lie one over the other, away from the crown, and stand off at their ends.
			const from = downOf(d);
			if (from > mix(80, 100, smooth(95, 140, Math.abs(round)))) continue;
			const reach = (44 + 22 * next()) * (1 + 0.5 * how.long);
			const lean = (next() - 0.5) * 26;
			// Over the ears and behind they end at many heights, or it would be a cap's rim.
			const low = mix(88, 108, smooth(95, 140, Math.abs(round))) + 18 * next();
			const to = Math.max(from + 16, Math.min(from + reach, low));
			const on = (t: number, off: number) =>
				skull.at(
					dirOf(mix(from, to, t), round + lean * t * smooth(0, 50, from)),
					off * full,
				);
			path = through(
				skull,
				[
					on(0, -0.004),
					on(0.3, 0.02),
					on(0.68, 0.024),
					on(1, 0.02 + 0.03 * next()),
				],
				10,
				0.008,
			);
		}
		solids.lock(path, {
			wide: thick,
			thick: thick * 0.9,
			root: 0.45,
			full: long ? 5 : 2.4,
			strip: k,
			line: long ? 0.85 : 0.6,
			slim: long,
			knots: long ? 0.3 : 0.08,
		});
	}
}
