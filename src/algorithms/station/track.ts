/** A track: ballast, sleepers of wood or of concrete, two rails, and at its end a buffer. */
import {
	board,
	type Built,
	frame,
	type Of,
	type P,
	quad,
	toned,
} from "../house/pieces";
import { oblong, railed, swept } from "../house/swept";
import { GROUND } from "./deck";
import type { Era, Land } from "./values";

export type Track = {
	z: number;
	x: P;
	/** Whether it ends there, before a buffer. */
	stops: boolean;
};
/** Metres from one rail to the other. */
export const gauge = { japan: 1.067, west: 1.435 } as const;
/** From a platform's edge to the middle of the next track, and from there to the one after. */
export const BESIDE = { japan: 1.5, west: 1.6 } as const;
export const APART = 3.9;

/** Metres from the station's middle. */
const FAR = 130;

export function track(
	out: Built,
	{ z, x, stops }: Track,
	land: Land,
	seen: Era,
	seed: number,
) {
	const f = frame([0, 0, z]);
	const [from, to] = [stops ? x[0] + 1.6 : x[0], x[1]];
	const wood = seen === "1900" || seen === "1950";
	const half = gauge[land] / 2 + 0.035;
	const long = land === "japan" ? 1.05 : 1.3;
	// The bed: level under the sleepers, and down at both sides.
	const bed: Of = {
		stuff: "ballast",
		tint: wood ? [0.45, 0.42, 0.38] : [0.49, 0.475, 0.45],
		seed: seed % 97,
	};
	const [top, foot, wide] = [-0.17, GROUND, long + 0.28];
	const span = [from, to] as const;
	quad(
		out,
		f,
		[
			[span[0], top, wide],
			[span[1], top, wide],
			[span[1], top, -wide],
			[span[0], top, -wide],
		],
		bed,
		{ from: [span[0], 0] },
	);
	for (const s of [1, -1]) {
		const [a, b] = s > 0 ? span : [span[1], span[0]];
		quad(
			out,
			f,
			[
				[a, foot, s * (wide + 0.2)],
				[b, foot, s * (wide + 0.2)],
				[b, top, s * wide],
				[a, top, s * wide],
			],
			bed,
			{ from: [a, 0] },
		);
	}
	const each = wood ? 0.62 : 0.6;
	// (Far off nobody tells the sleepers from the stones between them.)
	const start = Math.max(from, -FAR);
	const many = Math.floor((Math.min(to, FAR) - start) / each);
	for (let k = 0; k < many; k++) {
		const at = start + (k + 0.5) * each;
		const of: Of = wood
			? {
					stuff: "timber",
					tint: toned([0.36, 0.315, 0.27], 0.88 + 0.06 * ((k * 7) % 5)),
					seed: (k * 57 + seed) % 256,
				}
			: { stuff: "plaster", tint: [0.55, 0.54, 0.515], seed: (k * 57) % 256 };
		board(
			out,
			f,
			[at - 0.115, top - 0.02, -long],
			[at + 0.115, -0.125, long],
			of,
			{ but: "d" },
		);
	}
	const steel: Of = { stuff: "iron", tint: [0.4, 0.345, 0.31], seed: 90 };
	for (const s of [-1, 1]) {
		swept(
			out,
			f,
			[
				[from, -0.068, s * half],
				[to, -0.068, s * half],
			],
			railed(0.125),
			steel,
		);
		// Where wheels run on it, it is bright.
		board(
			out,
			f,
			[from, -0.006, s * half - 0.024],
			[to, 0, s * half + 0.024],
			{ stuff: "iron", tint: [0.6, 0.61, 0.62], seed: 91 },
			{ but: "dlr" },
		);
	}
	if (!stops) return;
	const post: Of = { stuff: "iron", tint: [0.45, 0.29, 0.26], seed: 92 };
	for (const s of [-1, 1]) {
		swept(
			out,
			f,
			[
				[from + 0.1, -0.1, s * half],
				[from + 0.1, 1.02, s * half],
			],
			oblong(0.16, 0.16),
			post,
			{ up: [1, 0, 0] },
		);
		swept(
			out,
			f,
			[
				[from + 1.5, -0.02, s * half],
				[from + 0.14, 0.95, s * half],
			],
			oblong(0.12, 0.14),
			post,
		);
	}
	board(out, f, [from + 0.18, 0.82, -1.05], [from + 0.4, 1.12, 1.05], {
		stuff: "timber",
		tint: [0.5, 0.3, 0.26],
		seed: 93,
	});
}
