/** Straight and wavy hair worn loose: a mass under, locks over it, and what falls on the face. */
import type { Hairdo } from "./hair";
import { SHADE } from "./hair-art";
import { type Run, run, waved } from "./hair-flow";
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
import { type SheetName, sheeted } from "./hair-sheets";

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
	/** It is all but hidden by what lies over it, and dark between. */
	shade?: boolean;
	/** Millimetres past the hairline. */
	past: Three;
	/** How far down the sides and the back hang; without it they end by the hairline. */
	hem?: [Level, Level];
	flare?: number;
	under?: number;
	/** Between which angles the hanging hair falls open round the face. */
	frame?: [number, number];
	/** Points round the lower edge of the mass: how many, and how deep in millimetres. */
	tuft?: [number, number];
	/** The side away from the parting stands off so many times as far. */
	lean?: number;
	/** It springs from a peak over the brow and comes down to the temples on either side. */
	peak?: boolean;
	/** Locks laid out by hand (./hair-drawn.ts). */
	drawn?: Drawing;
	/** Or all of it one sheet of locks (./hair-sheets.ts), over a mass that is but its lining. */
	sheet?: SheetName;
	/** Its parting is at least so far from the middle, 1 being over the eye. */
	aside?: number;
	/** Millimetres to either side, and from crest to crest. */
	wave?: [number, number];
}

export const cuts = {
	short: {
		lift: [21, 15, 8, 10],
		whorl: [28, 178],
		past: [13, 3, 12],
		sheet: "crop",
	},
	sidePart: {
		lift: [22, 19, 7, 9],
		parted: true,
		past: [0, 2, 9],
		sheet: "swept",
		aside: 1.7,
		peak: true,
	},
	quiff: {
		lift: [26, 22, 4, 7],
		whorl: [48, 180],
		past: [-2, -2, 6],
		sheet: "quiff",
	},
	undercut: {
		lift: [30, 24, 7, 7],
		whorl: [34, 160],
		past: [0, -26, -36],
		sheet: "over",
	},
	curtain: {
		parted: true,
		past: [-2, 0, 16],
		sheet: "waves",
		peak: true,
		lift: [17, 13, 9, 10],
	},
	messy: {
		lift: [19, 15, 10, 11],
		whorl: [26, 170],
		past: [18, 6, 18],
		wave: [5, 75],
		sheet: "messy",
	},
	waves: {
		lift: [30, 24, 32, 24],
		parted: true,
		past: [-2, 4, 10],
		sheet: "waves",
		peak: true,
		wave: [6, 92],
	},
	sweptWaves: {
		lift: [26, 22, 17, 13],
		parted: true,
		past: [-2, 0, 10],
		wave: [12, 74],
		peak: true,
		lean: 2.2,
		sheet: "tossed",
		aside: 1.3,
	},
	backWaves: {
		lift: [20, 17, 11, 12],
		whorl: [52, 180],
		past: [-2, 0, 9],
		wave: [6, 96],
		sheet: "backward",
	},
	sweptBack: {
		lift: [17, 14, 9, 10],
		whorl: [50, 180],
		past: [-2, 0, 7],
		wave: [3, 110],
		sheet: "sweptBack",
	},
	mediumWaves: {
		lift: [26, 22, 25, 25],
		parted: true,
		past: [-2, 0, 0],
		hem: ["mouth", "neck"],
		frame: [64, 84],
		flare: 16,
		tuft: [12, 26],
		wave: [7, 100],
		sheet: "layered",
		peak: true,
	},
	pixie: {
		lift: [16, 14, 20, 20],
		past: [-2, 14, 16],
		peak: true,
		sheet: "pixie",
		parted: true,
		aside: 0.8,
	},
	bob: {
		lift: [18, 15, 42, 44],
		parted: true,
		past: [-2, 0, 0],
		hem: ["chin", "chin"],
		frame: [64, 84],
		flare: 8,
		under: 46,
		tuft: [15, 3],
		sheet: "bob",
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
		tuft: [15, 3],
		sheet: "bangs",
		peak: true,
	},
	shoulder: {
		lift: [20, 16, 20, 25],
		parted: true,
		past: [-4, 0, 0],
		hem: ["shoulder", "shoulder"],
		frame: [56, 76],
		flare: 14,
		under: 8,
		tuft: [13, 24],
		sheet: "long",
		peak: true,
	},
	wavyBob: {
		lift: [22, 18, 40, 42],
		parted: true,
		past: [-2, 0, 0],
		hem: ["chin", "neck"],
		frame: [64, 84],
		flare: 30,
		tuft: [12, 10],
		wave: [7, 84],
		peak: true,
		sheet: "flicked",
	},
	long: {
		lift: [18, 14, 19, 24],
		parted: true,
		past: [-4, 0, 0],
		hem: ["chest", "waist"],
		flare: 18,
		tuft: [11, 45],
		frame: [56, 76],
		sheet: "long",
		peak: true,
	},
	longWaves: {
		lift: [22, 17, 24, 30],
		parted: true,
		past: [-4, 0, 0],
		hem: ["chest", "chest"],
		flare: 30,
		tuft: [11, 40],
		wave: [13, 115],
		frame: [56, 76],
		sheet: "long",
		peak: true,
	},
	elder: {
		lift: [16, 13, 34, 26],
		past: [-2, 8, 16],
		wave: [5, 80],
		peak: true,
		parted: true,
		sheet: "combedOver",
	},
} satisfies Record<string, Cut>;

/** Hair drawn close to the head. */
export const tight: Cut = {
	lift: [8, 6, 6, 6],
	whorl: [20, 180],
	past: [0, 1, 5],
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
	else past += how.long * 14;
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

/** Close to the skin over the brow: what one sees between the locks that part there lies in their shade. */
function shaded(solids: Solids, skull: Skull, how: Hairdo) {
	const [wide, tall] = [17, 6];
	const points: P[] = [];
	const uvs: number[] = [];
	const faces: number[] = [];
	const seen: boolean[] = [];
	for (let i = 0; i < wide; i++) {
		const round = 56 * (1 - (2 * i) / (wide - 1));
		let edge = 104;
		while (edge > 30 && skull.within(dirOf(edge, round), how) < 0.5) edge--;
		for (let j = 0; j < tall; j++) {
			const t = j / (tall - 1);
			const d = dirOf(mix(edge, Math.min(edge, 16), t), round);
			points.push(skull.at(d, 0.0006 + 0.004 * smooth(0, 0.5, t)));
			uvs.push(SHADE, 0.5);
			seen.push(!skull.hidden?.(d));
		}
	}
	for (let i = 0; i + 1 < wide; i++)
		for (let j = 0; j + 1 < tall; j++) {
			const a = i * tall + j;
			const four = [a, a + tall, a + 1, a + tall + 1] as const;
			if (four.every((v) => seen[v]))
				faces.push(four[0], four[2], four[1], four[1], four[2], four[3]);
		}
	solids.plain(
		points,
		faces,
		uvs,
		points.map(() => 0),
	);
}

export function grown(
	solids: Solids,
	skull: Skull,
	asked: Hairdo,
	cut: Cut,
	next: () => number,
) {
	const how = {
		...asked,
		part:
			(asked.part < 0 ? -1 : 1) *
			(Math.max(cut.aside ?? 0, Math.abs(asked.part)) +
				(cut.sheet === "swept" ? asked.partDepth : 0)),
	};
	const [many, count] =
		cut.fine ??
		(cut.sheet || cut.shade
			? [60, cut.hem ? 18 : 14]
			: [64, (cut.hem ? 22 : 16) + (cut.wave ? 6 : 0)]);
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
	const opens = !!cut.sheet && !!cut.parted;
	const strands = Array.from({ length: many }, (_, i) => {
		const round = signed((i / many) * 360);
		if (opens && Math.abs(round) < 40)
			return Array.from({ length: count }, () => skull.c);
		const own = runOf(skull, how, cut, round);
		// The lining of a sheet closes the view to the scalp from below.
		if (cut.sheet) {
			const { lift } = own;
			own.lift = (down, within) => lift(down, within) * 0.4;
			own.hem += 0.035;
			own.flare = 0;
			// It ends within the hairline, or its edge would show under theirs.
			if (Number.isFinite(own.past))
				own.past -=
					Math.max(0, own.past + 5 - cut.past[0]) *
					smooth(8, 34, Math.abs(round)) *
					(1 - 0.6 * smooth(90, 120, Math.abs(round)));
			// Beside the forehead too, until the cut hangs beside the face.
			else {
				const [from] = cut.frame ?? [38];
				const a = Math.abs(round);
				if (a < from)
					own.past = mix(cut.hem ? -3 : -15, 30, smooth(from - 10, from, a));
			}
		}
		const tip =
			// Points of a lining would come out through the ears.
			cut.sheet && !cut.hem
				? -2
				: cut.tuft && Math.abs(round) >= 55
					? point(round, cut.tuft[0], phase) * cut.tuft[1]
					: 0;
		if (Number.isFinite(own.hem))
			own.hem -= (tip / 1000) * smooth(60, 90, Math.abs(round));
		else own.past += tip;
		return wavy(run(skull, how, own, count), round);
	});
	solids.mass(
		strands,
		0.006,
		0.6,
		cut.sheet || cut.shade ? "shade" : cut.flat,
		cut.hem !== undefined,
	);
	if (opens) shaded(solids, skull, how);

	// A head that has gone bare in front has nothing left to fall on the face.
	if (how.bald === "none" || how.bald === "crown") {
		if (cut.sheet)
			sheeted(solids, skull, how, cut.sheet, next, {
				hem: cut.hem ? height(skull, cut.hem[0]) - how.long * 0.06 : 0,
				over: (p) => over(skull, how, cut, p),
				run: (round, longer) => {
					const own = runOf(skull, how, cut, signed(round));
					own.past += longer;
					own.hem -= longer / 1000;
					return run(skull, how, own, 28);
				},
				wavy,
			});
		else if (cut.drawn)
			drawn(solids, skull, how, cut.drawn, next, (p) =>
				over(skull, how, cut, p),
			);
	}
}
