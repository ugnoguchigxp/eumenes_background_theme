/** Stairs, straight up with landings. */
import { seeded } from "../limits";
import {
	board,
	built,
	frame,
	type Of,
	quad,
	type Rgb,
	toned,
} from "../house/pieces";
import { oblong, swept } from "../house/swept";
import { type Asked, understood, type Values } from "../values";
import type { V } from "../vector";
import { type Along, guarded } from "./guard";
import { type Climb, guards, type Paint, steps } from "./kind";

export const stairsValues = {
	rise: { means: "how high they go up", usual: 5.4, least: 0.2, most: 12 },
	wide: {
		means: "how wide they are between their handrails",
		usual: 2,
		least: 0.9,
		most: 8,
	},
	riser: {
		means: "how high each step is at the most; 0.16 or less is easy to go up",
		usual: 0.16,
		least: 0.1,
		most: 0.21,
	},
	tread: {
		means: "how deep each step is",
		usual: 0.3,
		least: 0.24,
		most: 0.45,
	},
	flight: {
		means: "how many steps there are at the most from one landing to the next",
		usual: 18,
		least: 4,
		most: 60,
		whole: true,
	},
	landing: { means: "how deep a landing is", usual: 1.3, least: 1, most: 3 },
	of: { means: "what they are of", usual: "concrete", of: steps },
	guard: {
		means:
			"what is at their sides: iron bars, rails, sheets of steel, glass, or the walls that they stand between",
		usual: "panel",
		of: guards,
	},
	hands: {
		means: "how many handrails there are one over the other, 1 or 2",
		usual: 2,
		least: 1,
		most: 2,
		whole: true,
	},
	nosing: {
		means: "whether a band of colour marks the edge of each step, 0 or 1",
		usual: 1,
		least: 0,
		most: 1,
		whole: true,
	},
} as const satisfies Values;
export type StairsAsked = Asked<typeof stairsValues>;

/** Wider than this there is a handrail in the middle too. */
export const BROAD = 4;
/** How deep the coloured band along a step's edge is. */
const BAND = 0.05;
const stuffOf: Record<StairsAsked["of"], Of> = {
	wood: { stuff: "timber", tint: [0.45, 0.385, 0.31], seed: 20 },
	stone: { stuff: "plaster", tint: [0.55, 0.535, 0.5], seed: 20 },
	concrete: { stuff: "concrete", tint: [0.54, 0.535, 0.515], seed: 20 },
	steel: { stuff: "iron", tint: [0.45, 0.46, 0.46], seed: 20 },
};

/** The steps of it: how far off the front edge of each is, and how high it is. The last is the floor that they lead to. */
export function treadsOf({ rise, riser, tread, flight, landing }: StairsAsked) {
	const many = Math.max(1, Math.ceil(rise / riser - 1e-9));
	const flights = Math.ceil(many / flight);
	const each = Math.ceil(many / flights);
	const high = rise / many;
	return Array.from({ length: many }, (_, k) => ({
		far: k * tread + Math.floor(k / each) * (landing - tread),
		high: (k + 1) * high,
		/** It begins behind a landing. */
		first: k % each === 0,
	}));
}

export function stairs(
	asked: Readonly<Record<string, unknown>>,
	seed: number,
	paint: Paint = [0.5, 0.52, 0.53],
	/** Metres that the lower end lies under open sky no more, seen from above: how dark it gets. */
	open: (far: number) => number = () => 1,
): Climb {
	seeded(seed);
	const own = understood(stairsValues, asked);
	const { rise, wide, tread, of, guard, hands, nosing } = own;
	const [shape, panes] = [built(), built()];
	const f = frame([0, 0, 0]);
	const treads = treadsOf(own);
	const half = wide / 2;
	const long = treads.at(-1)!.far;
	const base = stuffOf[of];
	const band: Of = {
		stuff: "paint",
		tint:
			of === "stone" || of === "wood" ? [0.5, 0.45, 0.34] : [0.62, 0.55, 0.33],
		seed: 21,
	};
	const step = treads[0]!.high;
	for (const [k, { far, high }] of treads.entries()) {
		const next = treads[k + 1];
		const stuff: Of = {
			...base,
			tint: toned(base.tint as Rgb, 0.96 + 0.03 * ((k * 5) % 3)),
			seed: (20 + k * 31 + seed) % 256,
		};
		const light = open(far);
		const at = (x: number, y: number, z: number): V => [x, y, -z];
		quad(
			shape,
			f,
			[
				at(-half, high - step, far),
				at(half, high - step, far),
				at(half, high, far),
				at(-half, high, far),
			],
			{ ...stuff, tint: toned(stuff.tint, 0.84) },
			{ open: [light, light, light, light], from: [-half, 0] },
		);
		if (!next) break;
		const top = (from: number, to: number, own: Of) =>
			quad(
				shape,
				f,
				[
					at(-half, high, from),
					at(half, high, from),
					at(half, high, to),
					at(-half, high, to),
				],
				own,
				{ open: [light, light, light, light], from: [-half, from] },
			);
		if (nosing) top(far, far + BAND, band);
		top(far + (nosing ? BAND : 0), next.far, stuff);
	}
	// The line that its sides follow: up each flight, and level over each landing.
	const line: Along[] = [[0, step * 0.5]];
	for (const [k, { far, high, first }] of treads.entries()) {
		if (!k || !first) continue;
		const landed = treads[k - 1]!;
		line.push([landed.far, landed.high], [far, high - step]);
	}
	line.push([long, rise]);
	const walled = guard === "wall";
	const slab = of === "wood" ? 0 : 0.16;
	if (!walled) {
		const cheek: Of = { ...base, seed: 33, tint: toned(base.tint, 1.04) };
		for (const s of [-1, 1])
			swept(
				shape,
				f,
				line.map(([far, y]): V => [s * (half + 0.05), y - 0.12, -far]),
				oblong(0.1, 0.42),
				of === "steel" ? { stuff: "iron", tint: paint, seed: 22 } : cheek,
				{ ends: true },
			);
		// What one sees from under it: a slab, or the backs of the steps.
		for (let i = 1; i < line.length; i++) {
			const [a, b] = [line[i - 1]!, line[i]!];
			const under = slab + 0.12;
			quad(
				shape,
				f,
				[
					[half, a[1] - under, -a[0]],
					[-half, a[1] - under, -a[0]],
					[-half, b[1] - under, -b[0]],
					[half, b[1] - under, -b[0]],
				],
				{ ...base, tint: toned(base.tint, 0.92), seed: 34 },
				{ open: [0.85, 0.85, 0.85, 0.85] },
			);
		}
	}
	const look = { guard, two: hands === 2, paint };
	const edge = walled ? half : half + 0.05;
	guarded({ shape, panes }, f, -edge, 1, line, look);
	guarded({ shape, panes }, f, edge, -1, line, look);
	if (wide > BROAD) {
		const middle = { ...look, guard: "rails" as const };
		guarded({ shape, panes }, f, 0, 1, line, { ...middle, high: 0.9 });
	}
	if (of === "wood" && !walled)
		board(shape, f, [-half - 0.1, -0.02, -0.06], [half + 0.1, 0.05, 0.04], {
			...base,
			seed: 35,
		});
	return {
		shape,
		panes,
		moves: [],
		wide: walled ? wide : wide + 0.2,
		long,
		rise,
		stands(x, z) {
			if (Math.abs(x) > half || -z < 0 || -z > long) return;
			return treads.findLast(({ far }) => far <= -z + 1e-9)?.high;
		},
	};
}
