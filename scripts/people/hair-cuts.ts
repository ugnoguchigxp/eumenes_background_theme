/** Straight and wavy hair worn loose: a mass under, locks over it, and what falls on the face. */
import type { Hairdo } from "./hair";
import { evened, type Run, run, swirled, waved } from "./hair-flow";
import {
	dirOf,
	downOf,
	mix,
	type P,
	type Skull,
	smooth,
	sub,
	unit,
} from "./hair-head";
import type { Solids } from "./hair-mesh";
import { type Drawing, drawn } from "./hair-drawn";
import { type Fringe, fringe, quiffed, sideLocks } from "./hair-front";
import { swept, tousled, type Tufts } from "./hair-tufts";

export type Level =
	"eye" | "nose" | "mouth" | "chin" | "neck" | "shoulder" | "chest" | "waist";
export const height = (skull: Skull, level: Level) =>
	level === "neck" ? skull.chin - 0.035 : skull[level];

type Three = [front: number, side: number, back: number];
export interface Cut {
	/** Millimetres off the skin: over the top, in front, at the sides, behind. */
	lift: [number, number, number, number];
	/** Where it grows from, when it has no parting: down from the top, round. */
	whorl?: [number, number];
	parted?: boolean;
	/** Strands round the head and corners along one, when not the usual. */
	fine?: [number, number];
	/** Without lines in the mass. */
	flat?: boolean;
	/** Millimetres past the hairline. */
	past: Three;
	/** How far down the sides and the back hang; without it they end by the hairline. */
	hem?: [Level, Level];
	flare?: number;
	under?: number;
	/** Between which angles the hanging hair falls open round the face. */
	frame?: [number, number];
	/** Points round the lower edge of the mass: how many, and how deep in millimetres. */
	tuft: [number, number];
	/** Locks over the mass: how many, how wide in millimetres, how far they reach past it. */
	low?: [number, number, number];
	/** Shorter locks over the crown: how many, how wide. */
	top?: [number, number];
	fringe: Fringe;
	/** The side away from the parting stands off so many times as far. */
	lean?: number;
	/** It springs from a peak over the brow and comes down to the temples on either side. */
	peak?: boolean;
	/** Locks laid out by hand (./hair-drawn.ts). */
	drawn?: Drawing;
	/** A quiff stands up from the hairline. */
	quiff?: boolean;
	/** Separate tufts standing off the head, or a smooth sweep over the brow. */
	tufts?: Tufts;
	sweep?: boolean;
	/** Locks before the ears, down to here. */
	sides?: Level;
	/** Millimetres to either side, and from crest to crest. */
	wave?: [number, number];
	/** How strong the drawn line is along the upper part of a lock. */
	line?: number;
}

export const cuts = {
	short: {
		lift: [21, 15, 8, 10],
		whorl: [28, 178],
		past: [0, 3, 12],
		tuft: [17, 10],
		low: [9, 34, 9],
		top: [6, 36],
		fringe: "short",
	},
	sidePart: {
		lift: [22, 19, 7, 9],
		parted: true,
		past: [0, 2, 9],
		tuft: [15, 7],
		low: [8, 32, 5],
		fringe: "neat",
		line: 0.55,
	},
	quiff: {
		lift: [26, 22, 4, 7],
		whorl: [48, 180],
		past: [-2, -2, 6],
		tuft: [14, 5],
		low: [7, 34, 3],
		fringe: "none",
		quiff: true,
		line: 0.55,
	},
	undercut: {
		lift: [30, 24, 2, 2],
		whorl: [34, 160],
		past: [0, -26, -36],
		tuft: [12, 14],
		low: [7, 36, 8],
		top: [6, 34],
		fringe: "over",
	},
	curtain: {
		parted: true,
		past: [-2, 0, 16],
		tuft: [14, 14],
		fringe: "none",
		line: 0.5,
		drawn: "waves",
		peak: true,
		lift: [17, 13, 9, 10],
	},
	messy: {
		lift: [19, 15, 10, 11],
		whorl: [26, 170],
		past: [2, 0, 18],
		tuft: [13, 22],
		fringe: "none",
		tufts: { part: 20, rough: 1, flick: 14, wave: 0.004, brow: 66 },
		wave: [5, 75],
		line: 0.6,
	},
	waves: {
		lift: [19, 18, 34, 26],
		parted: true,
		past: [-2, 4, 10],
		tuft: [13, 24],
		low: [14, 32, 16],
		fringe: "none",
		drawn: "waves",
		peak: true,
		wave: [10, 58],
		line: 0.55,
	},
	sweptWaves: {
		lift: [26, 22, 17, 13],
		parted: true,
		past: [-2, 0, 10],
		tuft: [12, 12],
		low: [8, 34, 8],
		fringe: "none",
		wave: [9, 62],
		line: 0.55,
		drawn: "asymmetric",
		peak: true,
		lean: 2.2,
	},
	backWaves: {
		lift: [20, 17, 11, 12],
		whorl: [52, 180],
		past: [-2, 0, 9],
		tuft: [12, 22],
		low: [12, 34, 14],
		fringe: "none",
		wave: [9, 66],
		line: 0.6,
		drawn: "back",
	},
	mediumWaves: {
		lift: [26, 22, 25, 25],
		parted: true,
		past: [-2, 0, 0],
		hem: ["mouth", "neck"],
		frame: [50, 66],
		flare: 16,
		tuft: [12, 26],
		low: [15, 34, 18],
		fringe: "none",
		wave: [11, 74],
		line: 0.55,
		drawn: "waves",
		peak: true,
	},
	pixie: {
		lift: [16, 14, 20, 20],
		whorl: [28, 180],
		past: [-2, 14, 16],
		tuft: [14, 10],
		low: [9, 34, 10],
		fringe: "none",
		line: 0.3,
		drawn: "pixie",
		peak: true,
	},
	bob: {
		lift: [18, 15, 42, 44],
		parted: true,
		past: [-2, 0, 0],
		hem: ["chin", "chin"],
		frame: [64, 84],
		flare: 8,
		under: 46,
		tuft: [15, 9],
		low: [11, 42, 6],
		fringe: "none",
		line: 0.3,
		drawn: "bob",
		peak: true,
	},
	bangsBob: {
		lift: [17, 15, 40, 40],
		whorl: [26, 180],
		past: [-2, 0, 0],
		hem: ["mouth", "chin"],
		frame: [62, 82],
		flare: 4,
		under: 36,
		tuft: [15, 9],
		low: [11, 42, 6],
		fringe: "none",
		line: 0.3,
		drawn: "bangs",
		peak: true,
	},
	shoulder: {
		lift: [20, 16, 20, 25],
		parted: true,
		past: [-4, 0, 0],
		hem: ["shoulder", "shoulder"],
		frame: [44, 66],
		flare: 14,
		under: 8,
		tuft: [13, 24],
		low: [12, 40, 12],
		fringe: "none",
		sweep: true,
		sides: "neck",
		line: 0.35,
	},
	wavyBob: {
		lift: [22, 18, 40, 42],
		parted: true,
		past: [-2, 0, 0],
		hem: ["chin", "neck"],
		frame: [44, 64],
		flare: 30,
		tuft: [12, 26],
		low: [16, 38, 22],
		fringe: "none",
		wave: [11, 85],
		line: 0.5,
		drawn: "wavyBob",
		peak: true,
	},
	long: {
		lift: [18, 14, 19, 24],
		parted: true,
		past: [-4, 0, 0],
		hem: ["chest", "waist"],
		flare: 18,
		tuft: [11, 45],
		low: [13, 40, 20],
		fringe: "curtain",
		sides: "chest",
		line: 0.35,
	},
	longWaves: {
		lift: [22, 17, 24, 30],
		parted: true,
		past: [-4, 0, 0],
		hem: ["chest", "chest"],
		flare: 30,
		tuft: [11, 40],
		low: [15, 36, 25],
		fringe: "curtain",
		sides: "shoulder",
		wave: [13, 115],
		line: 0.55,
	},
	elder: {
		lift: [14, 13, 26, 22],
		past: [-2, 8, 16],
		tuft: [13, 16],
		low: [13, 34, 11],
		fringe: "none",
		wave: [5, 80],
		line: 0.55,
		drawn: "elder",
		peak: true,
		parted: true,
	},
} satisfies Record<string, Cut>;

/** Hair drawn close to the head. */
export const tight: Cut = {
	lift: [8, 6, 6, 6],
	whorl: [20, 180],
	past: [0, 1, 5],
	tuft: [0, 0],
	fringe: "none",
	flat: true,
};

/** Where a strand grows from: the whorl, or its place along the parting. */
function rootOf(cut: Cut, part: number, round: number): P {
	if (!cut.parted) return dirOf(...(cut.whorl ?? [30, 180]));
	const a = (round * Math.PI) / 180;
	return unit([part * 0.45, 1, 0.85 * Math.cos(a)]);
}

/** The run of hair toward an angle, -180 to 180: how far it stands off, and where it ends. */
export function runOf(skull: Skull, how: Hairdo, cut: Cut, round: number): Run {
	const a = Math.abs(round);
	const [top, front, side, back] = cut.lift;
	const far = cut.lean && round * (how.part < 0 ? 1 : -1) > 0 ? cut.lean : 1;
	const base =
		a < 90
			? mix(front, side * far, smooth(25, 85, a))
			: mix(side * far, back, smooth(100, 160, a));
	const full = 1 + 0.45 * how.full;
	// Hanging hair opens round the face from the brow down to its length; other hair follows the hairline.
	const framing = cut.hem !== undefined && a >= 40;
	let past = a < 52 ? cut.past[0] : a < 128 ? cut.past[1] : cut.past[2];
	// Drawn locks cover where the forehead opens: the mass goes round it in one curve.
	if (cut.peak && a < 78)
		past =
			mix(cut.past[0], cut.past[1], smooth(30, 70, a)) +
			24 * smooth(10, 38, a) * smooth(78, 58, a);
	let hem = Number.NEGATIVE_INFINITY;
	if (cut.hem && framing) {
		const low =
			mix(
				height(skull, cut.hem[0]),
				height(skull, cut.hem[1]),
				smooth(100, 160, a),
			) -
			how.long * (how.long > 0 ? 0.09 : 0.045);
		const [from, to] = cut.frame ?? [38, 68];
		hem = mix(skull.brow + 0.02, low, smooth(from, to, a));
		past = Number.POSITIVE_INFINITY;
	} else if (a < 52) past += how.fringe * 8;
	// Tufts grow longer by themselves, and the mass under them stays off the ears.
	else if (!cut.tufts || a >= 128) past += how.long * 14;
	return {
		root: rootOf(cut, how.part, round),
		via: dirOf(58, round),
		round,
		past,
		hem,
		flare: ((cut.flare ?? 0) * full) / 1000,
		under: (cut.under ?? 0) / 1000,
		lift: (down, within) => {
			const off = mix(top, base, smooth(15, 70, down)) * full;
			const edge = framing ? 1 : 0.22 + 0.78 * smooth(-4, 24, within);
			return (off * edge) / 1000;
		},
	};
}

/** 0 between two points of the edge, 1 at one. */
function point(round: number, many: number, phase: number) {
	if (!many) return 0;
	const k = (round / 360) * many + phase;
	return (1 - Math.abs(2 * (k - Math.floor(k)) - 1)) ** 1.7;
}

const signed = (round: number) => ((((round + 180) % 360) + 360) % 360) - 180;

/** Where this place is when it has left the mass, straight out from the head. */
function over(skull: Skull, how: Hairdo, cut: Cut, p: P): P {
	const [x, y, z] = sub(p, skull.c);
	const own = runOf(skull, how, cut, (Math.atan2(x, z) * 180) / Math.PI);
	const hangs = y < -0.04;
	if (hangs && own.hem > p[1]) return p;
	const d = hangs ? dirOf(96, own.round) : unit([x, y, z]);
	const within = skull.within(d, how);
	if (!hangs && within < -own.past) return p;
	const fall = hangs
		? smooth(0, 1, (skull.c[1] - 0.04 - p[1]) / (skull.c[1] - own.hem))
		: 0;
	const need =
		skull.radius(d) +
		own.lift(downOf(d), within) * skull.big +
		((own.flare ?? 0) - (own.under ?? 0) * fall) * fall +
		0.003;
	const by = need / Math.hypot(x, hangs ? 0 : y, z);
	if (by <= 1) return p;
	return [
		skull.c[0] + x * by,
		hangs ? p[1] : skull.c[1] + y * by,
		skull.c[2] + z * by,
	];
}

export function grown(
	solids: Solids,
	skull: Skull,
	how: Hairdo,
	cut: Cut,
	next: () => number,
) {
	const [many, count] = cut.fine ?? [
		96,
		(cut.hem ? 28 : 20) + (cut.wave ? 10 : 0),
	];
	const phase = next();
	const wavy = (path: P[], round: number) =>
		cut.wave
			? waved(
					skull,
					path,
					cut.wave[0] / 1000,
					cut.wave[1] / 1000,
					(round * Math.PI) / 45,
				)
			: path;
	const strands = Array.from({ length: many }, (_, i) => {
		const round = signed((i / many) * 360);
		const own = runOf(skull, how, cut, round);
		const tip =
			Math.abs(round) >= 55
				? point(round, cut.tuft[0], phase) * cut.tuft[1]
				: cut.tufts
					? point(round, 28, phase) * 11 - 4
					: 0;
		if (Number.isFinite(own.hem))
			own.hem -= (tip / 1000) * smooth(60, 90, Math.abs(round));
		else own.past += tip;
		return wavy(run(skull, how, own, count), round);
	});
	solids.mass(strands, 0.006, 0.6, cut.flat, cut.hem !== undefined);

	const full = 1 + 0.18 * how.full;
	const lock = (round: number, start: number, end: number, more: Extra) => {
		const own = runOf(skull, how, cut, round);
		const lift = own.lift;
		own.lift = (down, within) => lift(down, within) + more.off / 1000;
		own.past += more.past;
		own.hem -= more.past / 1000;
		const whole = wavy(run(skull, how, own, 40), round);
		const part = whole.slice(Math.round(start * 39), Math.round(end * 39) + 1);
		const points = cut.wave ? 26 : cut.hem ? 18 : 12;
		const path = swirled(skull, evened(part, points), more.swirl);
		solids.lock(path, {
			wide: (more.wide / 1000) * full,
			thick: 0.009 * full,
			strip: more.strip,
			...(cut.line === undefined ? {} : { line: cut.line }),
		});
	};
	if (cut.low) {
		const [n, wide, past] = cut.low;
		for (let k = 0; k < n; k++) {
			const round = signed(62 + (236 * (k + 0.15 + 0.7 * next())) / n);
			lock(round, 0.14 + 0.2 * next(), 1, {
				off: 2 + 2.5 * next(),
				past: past * (0.5 + next()),
				wide: wide * (0.8 + 0.4 * next()),
				swirl: (next() - 0.5) * (cut.hem ? 8 : 22),
				strip: k,
			});
		}
	}
	if (cut.top) {
		const [n, wide] = cut.top;
		for (let k = 0; k < n; k++)
			lock(signed(20 + (360 * (k + 0.7 * next())) / n), 0.08, 0.68, {
				off: 2.5 + 2 * next(),
				past: -8,
				wide: wide * (0.8 + 0.4 * next()),
				swirl: 10 + 18 * next(),
				strip: k + 1,
			});
	}
	// A head that has gone bare in front has nothing left to fall on the face.
	if (cut.tufts) tousled(solids, skull, how, cut.tufts, next);
	if (how.bald === "none" || how.bald === "crown") {
		const top = (cut.lift[0] / 1000) * (1 + 0.45 * how.full);
		fringe(solids, skull, how, cut.fringe, top, next);
		if (cut.drawn)
			drawn(solids, skull, how, cut.drawn, next, (p) =>
				over(skull, how, cut, p),
			);
		if (cut.quiff) quiffed(solids, skull, how);
		if (cut.sweep) swept(solids, skull, how, cut.lift[1] / 1000 + 0.005);
	}
	if (cut.sides && how.bald !== "horseshoe")
		sideLocks(solids, skull, how, height(skull, cut.sides), cut, next);
}
interface Extra {
	off: number;
	past: number;
	wide: number;
	swirl: number;
	strip: number;
}
