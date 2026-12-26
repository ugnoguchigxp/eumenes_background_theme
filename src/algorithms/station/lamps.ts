/** What lights a station: lanterns with a flame in them, bulbs under shades of enamel, tubes, and flat bright strips. */
import {
	board,
	type Built,
	type Frame,
	type Of,
	quad,
	type Rgb,
	toned,
	turned,
} from "../house/pieces";
import { oblong, rounded, swept } from "../house/swept";
import type { V } from "../vector";
import type { StationAsked } from "./styles";

export type LampKind = Exclude<StationAsked["lamp"], "none">;
/** The colour of its light, and how many metres of it one sees round it. */
export const lightOf: Record<
	LampKind,
	{ colour: Rgb; far: number; apart: number }
> = {
	gas: { colour: [1, 0.76, 0.46], far: 7, apart: 7 },
	shade: { colour: [1, 0.84, 0.6], far: 8.5, apart: 7 },
	tube: { colour: [0.86, 0.95, 0.88], far: 10, apart: 6 },
	strip: { colour: [0.95, 0.95, 0.9], far: 10, apart: 5 },
};
/** (Its number says that it shines in the lamps' own colour: see ../../parts/grounds/built.ts.) */
const glow = (tint: Rgb = [0.66, 0.65, 0.6]): Of => ({
	stuff: "lamp",
	tint,
	seed: 252,
});

/** Four panes under a small roof, its foot at the frame's place. */
function lantern(out: Built, f: Frame, at: V, iron: Of, size = 1) {
	const [low, top, high] = [0.1 * size, 0.16 * size, 0.36 * size];
	const [x, y, z] = at;
	const ring = (r: number, h: number): V[] => [
		[x - r, y + h, z + r],
		[x + r, y + h, z + r],
		[x + r, y + h, z - r],
		[x - r, y + h, z - r],
	];
	const [a, b, c] = [
		ring(low, 0.03),
		ring(top, high),
		ring(0.05 * size, high + 0.16 * size),
	];
	for (let k = 0; k < 4; k++) {
		const n = (k + 1) % 4;
		quad(out, f, [a[k]!, a[n]!, b[n]!, b[k]!], glow());
		quad(out, f, [b[k]!, b[n]!, c[n]!, c[k]!], iron);
		swept(out, f, [a[k]!, b[k]!], oblong(0.022, 0.022), iron, {
			up: [1, 0, 1],
		});
	}
	board(
		out,
		f,
		[x - low - 0.015, y, z - low - 0.015],
		[x + low + 0.015, y + 0.035, z + low + 0.015],
		iron,
	);
	board(
		out,
		f,
		[x - top - 0.015, y + high - 0.012, z - top - 0.015],
		[x + top + 0.015, y + high + 0.012, z + top + 0.015],
		iron,
	);
	turned(
		out,
		f,
		[x, y + high + 0.14 * size, z],
		[
			[0.05 * size, 0],
			[0.065 * size, 0.05 * size],
			[0, 0.11 * size],
		],
		iron,
		6,
	);
}
/** A shade like a wide hat, its bulb below, hanging from the frame's place by so much. */
function shaded(out: Built, f: Frame, [x, y, z]: V, enamel: Of) {
	turned(
		out,
		f,
		[x, y - 0.24, z],
		[
			[0.23, 0],
			[0.2, 0.05],
			[0.09, 0.12],
			[0.055, 0.15],
			[0.05, 0.24],
			[0, 0.25],
		],
		enamel,
		12,
	);
	// (Its inside is white, and throws the light down.)
	turned(
		out,
		f,
		[x, y - 0.24, z],
		[
			[0.09, 0.115],
			[0.2, 0.046],
			[0.226, 0.002],
		].toReversed() as unknown as [number, number][],
		{ stuff: "paint", tint: [0.7, 0.7, 0.67], seed: 121 },
		12,
	);
	turned(
		out,
		f,
		[x, y - 0.27, z],
		[
			[0, 0],
			[0.045, 0.025],
			[0.05, 0.06],
			[0.02, 0.13],
		],
		glow(),
		8,
	);
}

/** One that hangs under a roof, its foot at the frame's place and the roof `up` over it. A strip or a tube goes along the frame's x. */
export function hung(
	out: Built,
	f: Frame,
	kind: LampKind,
	up: number,
	half: number,
	paint: Rgb,
) {
	const iron: Of = {
		stuff: "iron",
		tint: kind === "gas" ? toned(paint, 0.9) : [0.42, 0.43, 0.43],
		seed: 122,
	};
	if (kind === "gas") {
		swept(
			out,
			f,
			[
				[0, up, 0],
				[0, 0.5, 0],
			],
			rounded(0.028, 6),
			iron,
			{ up: [1, 0, 0] },
		);
		lantern(out, f, [0, 0, 0], iron, 1);
	} else if (kind === "shade") {
		swept(
			out,
			f,
			[
				[0, up, 0],
				[0, 0.24, 0],
			],
			rounded(0.022, 6),
			iron,
			{ up: [1, 0, 0] },
		);
		shaded(out, f, [0, 0.26, 0], {
			stuff: "paint",
			tint: [0.26, 0.36, 0.33],
			seed: 120,
		});
	} else {
		const wide = kind === "tube" ? 0.085 : 0.05;
		for (const s of [-1, 1])
			swept(
				out,
				f,
				[
					[s * half * 0.75, up, 0],
					[s * half * 0.75, 0.04, 0],
				],
				rounded(0.014, 4),
				iron,
				{ up: [1, 0, 0] },
			);
		board(
			out,
			f,
			[-half, 0, -wide],
			[half, kind === "tube" ? 0.07 : 0.05, wide],
			{ stuff: "paint", tint: [0.64, 0.645, 0.63], seed: 123 },
			{ but: "d" },
		);
		if (kind === "tube")
			for (const z of [-0.045, 0.045])
				swept(
					out,
					f,
					[
						[-half + 0.03, -0.022, z],
						[half - 0.03, -0.022, z],
					],
					rounded(0.034, 6),
					glow([0.68, 0.69, 0.66]),
					{ smooth: true, ends: true },
				);
		else
			quad(
				out,
				f,
				[
					[-half, -0.001, -wide],
					[half, -0.001, -wide],
					[half, -0.001, wide],
					[-half, -0.001, wide],
				],
				glow([0.7, 0.7, 0.67]),
			);
	}
}
/** How high the light of one that stands is over its foot. */
export const STANDS = 3.5;
/** One on a post, its foot at the frame's place; what sticks out does so along the frame's z. */
export function standing(
	out: Built,
	f: Frame,
	kind: LampKind,
	paint: Rgb,
	west: boolean,
) {
	if (kind === "gas") {
		const iron: Of = { stuff: "iron", tint: toned(paint, 0.9), seed: 124 };
		turned(
			out,
			f,
			[0, 0, 0],
			[
				[0.13, 0],
				[0.13, 0.1],
				[0.085, 0.16],
				[0.08, 0.62],
				[0.1, 0.66],
				[0.05, 0.76],
				[0.036, STANDS - 0.32],
				[0.07, STANDS - 0.28],
				[0.05, STANDS - 0.22],
				[0, STANDS - 0.2],
			],
			iron,
			10,
		);
		board(
			out,
			f,
			[-0.24, STANDS - 0.52, -0.012],
			[0.24, STANDS - 0.496, 0.012],
			iron,
		);
		lantern(out, f, [0, STANDS - 0.22, 0], iron, 1.1);
	} else if (kind === "shade") {
		const post: Of = west
			? { stuff: "concrete", tint: [0.56, 0.555, 0.53], seed: 125 }
			: { stuff: "timber", tint: [0.42, 0.37, 0.31], seed: 126 };
		board(out, f, [-0.07, 0, -0.07], [0.07, STANDS + 0.35, 0.07], post, {
			but: "d",
		});
		const iron: Of = { stuff: "iron", tint: [0.32, 0.33, 0.33], seed: 127 };
		// (A bend like a swan's neck.)
		swept(
			out,
			f,
			[
				[0, STANDS + 0.1, 0.07],
				[0, STANDS + 0.34, 0.22],
				[0, STANDS + 0.4, 0.42],
				[0, STANDS + 0.32, 0.58],
				[0, STANDS + 0.2, 0.62],
			],
			rounded(0.034, 6),
			iron,
			{ right: [1, 0, 0], smooth: true },
		);
		shaded(out, f, [0, STANDS + 0.24, 0.62], {
			stuff: "paint",
			tint: west ? [0.3, 0.3, 0.3] : [0.26, 0.36, 0.33],
			seed: 120,
		});
	} else {
		const iron: Of = {
			stuff: "iron",
			tint: kind === "tube" && west ? [0.52, 0.25, 0.24] : [0.54, 0.55, 0.55],
			seed: 128,
		};
		swept(
			out,
			f,
			[
				[0, 0, 0],
				[0, STANDS + 0.06, 0],
			],
			rounded(kind === "tube" ? 0.11 : 0.09, 8),
			iron,
			{ up: [1, 0, 0], smooth: true },
		);
		board(out, f, [-0.14, 0, -0.14], [0.14, 0.03, 0.14], iron, { but: "d" });
		const [w, h] = kind === "tube" ? [0.66, 0.1] : [0.4, 0.045];
		board(
			out,
			f,
			[-w, STANDS + 0.03, -0.1],
			[w, STANDS + 0.03 + h, 0.1],
			iron,
			{ but: "d" },
		);
		quad(
			out,
			f,
			[
				[-w, STANDS + 0.028, -0.1],
				[w, STANDS + 0.028, -0.1],
				[w, STANDS + 0.028, 0.1],
				[-w, STANDS + 0.028, 0.1],
			],
			glow([0.69, 0.69, 0.66]),
		);
	}
}
