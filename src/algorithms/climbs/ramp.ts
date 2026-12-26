/** A slope for wheels: no steeper than one in twelve, with a level place at each 75 cm that it rises. */
import { seeded } from "../limits";
import { built, frame, type Of, quad } from "../house/pieces";
import { oblong, swept } from "../house/swept";
import { type Asked, understood, type Values } from "../values";
import type { V } from "../vector";
import { type Along, guarded } from "./guard";
import { type Climb, guards, type Paint } from "./kind";

export const rampValues = {
	rise: { means: "how high it goes up", usual: 1.1, least: 0.05, most: 4 },
	wide: {
		means: "how wide it is between its handrails",
		usual: 1.5,
		least: 1.2,
		most: 4,
	},
	slope: {
		means:
			"how many metres it rises for each metre along: one in twelve at the most",
		usual: 1 / 12,
		least: 1 / 20,
		most: 1 / 12,
	},
	guard: { means: "what is at its sides", usual: "rails", of: guards },
} as const satisfies Values;
export type RampAsked = Asked<typeof rampValues>;
/** From one level place to the next it rises no more than so; and so long is each. */
const [MOST, LEVEL] = [0.75, 1.5] as const;

export function ramp(
	asked: Readonly<Record<string, unknown>>,
	seed: number,
	paint: Paint = [0.5, 0.52, 0.53],
): Climb {
	seeded(seed);
	const { rise, wide, slope, guard } = understood(rampValues, asked);
	const [shape, panes] = [built(), built()];
	const f = frame([0, 0, 0]);
	const many = Math.ceil(rise / MOST - 1e-9);
	const run = rise / many / slope;
	const line: Along[] = [];
	for (let k = 0; k < many; k++) {
		const from = k * (run + LEVEL);
		line.push([from, (rise * k) / many], [from + run, (rise * (k + 1)) / many]);
	}
	const long = line.at(-1)![0];
	const half = wide / 2;
	const floor: Of = {
		stuff: "concrete",
		tint: [0.55, 0.545, 0.525],
		seed: seed % 251,
	};
	for (let i = 1; i < line.length; i++) {
		const [a, b] = [line[i - 1]!, line[i]!];
		const at = (x: number, [far, y]: Along): V => [x, y + 0.004, -far];
		quad(
			shape,
			f,
			[at(-half, a), at(half, a), at(half, b), at(-half, b)],
			floor,
			{ from: [-half, a[0]] },
		);
	}
	for (const s of [-1, 1] as const) {
		// A kerb that no wheel gets over, on a wall down to the ground.
		swept(
			shape,
			f,
			line.map(([far, y]): V => [s * (half + 0.06), y + 0.03, -far]),
			oblong(0.12, 0.12),
			floor,
			{ ends: true },
		);
		for (let i = 1; i < line.length; i++) {
			const [a, b] = [line[i - 1]!, line[i]!];
			const x = s * (half + 0.1);
			const four: readonly [V, V, V, V] = [
				[x, -0.4, -a[0]],
				[x, -0.4, -b[0]],
				[x, b[1], -b[0]],
				[x, a[1], -a[0]],
			];
			quad(
				shape,
				f,
				s > 0 ? four : [four[1], four[0], four[3], four[2]],
				{ ...floor, seed: 41 },
				{ from: [s > 0 ? a[0] : -b[0], 0] },
			);
		}
		guarded({ shape, panes }, f, s * (half + 0.06), -s as -1 | 1, line, {
			guard,
			two: true,
			paint,
		});
	}
	return {
		shape,
		panes,
		moves: [],
		wide: wide + 0.24,
		long,
		rise,
		stands(x, z) {
			const far = -z;
			if (Math.abs(x) > half || far < 0 || far > long) return;
			const i = line.findIndex(([to], k) => k > 0 && far <= to + 1e-9);
			const [a, b] = [line[i - 1]!, line[i]!];
			return a[1] + ((b[1] - a[1]) * (far - a[0])) / (b[0] - a[0] || 1);
		},
	};
}
