/** An escalator: its steps go by the second alone, so that any moment can be drawn by itself. */
import { seeded } from "../limits";
import {
	board,
	built,
	frame,
	type Of,
	type P,
	quad,
	toned,
} from "../house/pieces";
import { bow, oblong, swept } from "../house/swept";
import { type Asked, understood, type Values } from "../values";
import type { V } from "../vector";
import type { Climb, Moving, Paint } from "./kind";

export const escalatorValues = {
	rise: { means: "how high it goes up", usual: 5.4, least: 1.5, most: 12 },
	wide: {
		means:
			"how wide its steps are: 0.6 for one person, 1 for two beside each other",
		usual: 1,
		least: 0.6,
		most: 1,
	},
	runs: {
		means: "which way it goes, or that it stands still",
		usual: "up",
		of: ["up", "down", "still"],
	},
	speed: {
		means: "metres that a step goes in a second, along the slope",
		usual: 0.5,
		least: 0.3,
		most: 0.75,
	},
	side: {
		means: "what its sides are of",
		usual: "glass",
		of: ["glass", "steel"],
	},
} as const satisfies Values;
export type EscalatorAsked = Asked<typeof escalatorValues>;

/** Radians that it goes up by; how deep a step is; so many of them are level where one steps on and off. */
const SLOPE = Math.PI / 6;
const STEP = 0.4;
export const LEVEL = 3;
/** Metres over which it goes over from level to steep. */
const BEND = 1.2;
/** So much wider than its steps it is on each side; and its handrail is so high. */
const [SIDE, HAND] = [0.28, 0.98] as const;
/** The plates that one steps on from go so far out before the first step. */
export const PLATE = 1.3;

/** How high its steps are, so many metres from the first one: level, then steep, and level again. */
export function profileOf(rise: number) {
	const tan = Math.tan(SLOPE);
	const flat = LEVEL * STEP;
	const steep = rise / tan;
	// (As many whole steps as go in: or they would not close up into a ring.)
	const long = Math.ceil((2 * flat + steep + BEND) / STEP - 1e-9) * STEP;
	const start = (long - steep - BEND) / 2;
	const bend = (t: number) => (tan * t * t) / (2 * BEND);
	return {
		long,
		at(far: number) {
			const u = far - start;
			if (u <= 0) return 0;
			const total = steep + BEND;
			if (u >= total) return rise;
			if (u < BEND) return bend(u);
			if (u > total - BEND) return rise - bend(total - u);
			return bend(BEND) + tan * (u - BEND);
		},
	};
}

export function escalator(
	asked: Readonly<Record<string, unknown>>,
	seed: number,
	paint: Paint = [0.55, 0.56, 0.57],
): Climb {
	seeded(seed);
	const { rise, wide, runs, speed, side } = understood(escalatorValues, asked);
	const [shape, panes] = [built(), built()];
	const f = frame([0, 0, 0]);
	const { long, at: height } = profileOf(rise);
	const half = wide / 2;
	const steel: Of = { stuff: "iron", tint: [0.55, 0.56, 0.565], seed: 24 };
	const dark: Of = { stuff: "iron", tint: [0.27, 0.275, 0.28], seed: 25 };
	const some = Math.round(long / 0.6);
	/** Its line: the plates before it and behind it, and between them as its steps go. */
	const line = (from: number, to: number, up: number, x: number): V[] =>
		Array.from({ length: some + 1 }, (_, k) => {
			const far = from + ((to - from) * k) / some;
			return [x, height(far) + up, -far];
		});
	for (const s of [-1, 1] as const) {
		const x = s * (half + 0.13);
		// The skirt by the steps, the ledge over it, and the outer side down to under the steps.
		swept(
			shape,
			f,
			line(-0.55, long + 0.55, 0.16, x),
			oblong(SIDE - 0.05, 0.1),
			steel,
			{ ends: true },
		);
		swept(
			shape,
			f,
			line(-0.3, long + 0.3, -0.1, s * (half + 0.012)),
			oblong(0.02, 0.44),
			{ ...dark, tint: [0.36, 0.365, 0.37] },
		);
		swept(
			shape,
			f,
			line(-0.55, long + 0.55, -0.32, s * (half + SIDE - 0.035)),
			oblong(0.03, 0.9),
			{ stuff: "paint", tint: toned(paint, 1.05), seed: 26 },
			{ ends: true },
		);
		if (side === "glass") {
			const own = line(-0.42, long + 0.42, 0, x);
			for (let i = 1; i < own.length; i++) {
				const [a, b] = [own[i - 1]!, own[i]!];
				quad(
					panes,
					f,
					[
						[x, a[1] + 0.21, a[2]],
						[x, b[1] + 0.21, b[2]],
						[x, b[1] + HAND - 0.04, b[2]],
						[x, a[1] + HAND - 0.04, a[2]],
					],
					{ stuff: "pane", tint: [0.62, 0.67, 0.67], seed: 0 },
				);
			}
		} else
			swept(
				shape,
				f,
				line(-0.42, long + 0.42, (0.2 + HAND) / 2, x),
				oblong(0.04, HAND - 0.24),
				steel,
				{ ends: true },
			);
		// The handrail, and round at both ends down to the ledge.
		const belt: Of = { stuff: "paint", tint: [0.15, 0.15, 0.155], seed: 27 };
		const r = (HAND - 0.24) / 2;
		const low = HAND - r;
		const turnAt = (far: number, y: number, way: 1 | -1) =>
			bow(
				[x, y + low, -far],
				[
					[0, 1, 0],
					[0, 0, way],
				],
				r,
				0,
				Math.PI,
				7,
			);
		swept(
			shape,
			f,
			[
				...turnAt(-0.42, 0, 1).toReversed(),
				...line(-0.35, long + 0.35, HAND, x),
				...turnAt(long + 0.42, rise, -1),
			],
			oblong(0.075, 0.035),
			belt,
			{ right: [1, 0, 0] },
		);
	}
	// Its belly, and the plates before the first step and behind the last.
	const belly = line(-0.55, long + 0.55, -0.755, 0);
	const wideAll = half + SIDE - 0.04;
	for (let i = 1; i < belly.length; i++) {
		const [a, b] = [belly[i - 1]!, belly[i]!];
		quad(
			shape,
			f,
			[
				[wideAll, a[1], a[2]],
				[-wideAll, a[1], a[2]],
				[-wideAll, b[1], b[2]],
				[wideAll, b[1], b[2]],
			],
			{ stuff: "paint", tint: paint, seed: 28 },
			{ open: [0.85, 0.85, 0.85, 0.85] },
		);
	}
	for (const [z0, z1, y] of [
		[0, PLATE, 0],
		[-long - PLATE, -long, rise],
	] as const) {
		board(
			shape,
			f,
			[-half - 0.02, y - 0.05, z0],
			[half + 0.02, y + 0.008, z1],
			{ ...steel, tint: [0.5, 0.505, 0.51], seed: 29 },
			{ but: "d" },
		);
		const comb: P = z0 === 0 ? [-0.06, 0.1] : [-long - 0.1, -long + 0.06];
		board(
			shape,
			f,
			[-half - 0.01, y + 0.004, comb[0]],
			[half + 0.01, y + 0.016, comb[1]],
			{ stuff: "paint", tint: [0.62, 0.54, 0.3], seed: 30 },
			{ but: "d" },
		);
	}
	// One step: dark, ribbed, with a yellow edge on three sides.
	const step = built();
	const rib: Of = { stuff: "slats", tint: [0.34, 0.345, 0.35], seed: 31 };
	const mark: Of = { stuff: "paint", tint: [0.62, 0.54, 0.3], seed: 32 };
	const level = (x: P, z: P, of: Of) =>
		quad(
			step,
			f,
			[
				[x[0], 0, z[1]],
				[x[1], 0, z[1]],
				[x[1], 0, z[0]],
				[x[0], 0, z[0]],
			],
			of,
			{ from: [0, x[0]] },
		);
	const [inner, edge] = [half - 0.045, 0.035];
	level([-inner, inner], [-STEP, -edge], rib);
	level([-inner, inner], [-edge, 0], mark);
	for (const s of [-1, 1])
		level(s < 0 ? [-half, -inner] : [inner, half], [-STEP, 0], mark);
	quad(
		step,
		f,
		[
			[-half, -0.26, 0],
			[half, -0.26, 0],
			[half, 0, 0],
			[-half, 0, 0],
		],
		{ ...rib, tint: [0.27, 0.275, 0.28] },
	);
	const many = Math.round(long / STEP);
	const way = runs === "up" ? 1 : runs === "down" ? -1 : 0;
	const ahead = way * speed * Math.cos(SLOPE);
	const moves = Array.from({ length: many }, (_, k): Moving => ({
		shape: step,
		at(second) {
			const gone = (((k * STEP + ahead * second) % long) + long) % long;
			// (At the very end it goes in under the comb.)
			return [0, height(gone + STEP / 2), -gone];
		},
	}));
	return {
		shape,
		panes,
		moves,
		wide: wide + 2 * SIDE,
		long,
		rise,
		stands: (x, z) =>
			Math.abs(x) <= half && z <= PLATE && -z <= long + PLATE
				? height(Math.min(long, Math.max(0, -z)))
				: undefined,
	};
}
