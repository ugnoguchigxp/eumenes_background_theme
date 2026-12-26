/** Signs, as each time had them. What is on them nobody can read, marks that stand where writing would, but for the names that somebody asks for (./wording.ts). */
import {
	board,
	type Built,
	type Frame,
	type Of,
	type P,
	quad,
	type Rgb,
	toned,
	turned,
	within,
} from "../house/pieces";
import { rounded, swept } from "../house/swept";
import type { StationAsked } from "./styles";
import type { Era, Land } from "./values";
import { arranged, type Line, nameOf, type Said, worded } from "./wording";

/** How marks are made: with a brush, round, square and heavy, or round and fine. */
const hands = { brush: 0, round: 1, heavy: 2, fine: 3 } as const;
type Hand = keyof typeof hands;
type Face = {
	ground: Rgb;
	hand: Hand;
	lines: readonly Line[];
	/** Whether light comes out of it. */
	lit?: boolean;
	/** A band of colour across it, from one height to another. */
	bands?: readonly { y: P; tint: Rgb; x?: P }[];
};
const lettered = (tint: Rgb, hand: Hand, lit: boolean, seed: number): Of => ({
	stuff: "lettered",
	tint,
	seed: (hands[hand] + (lit ? 4 : 0)) * 32 + (((seed % 31) + 31) % 31),
});

/** What is seen on one side of a board `wide` by `high` about the frame's place, which it looks out of. */
function face(
	out: Built,
	f: Frame,
	[w, h]: P,
	{ ground, hand, lines, lit = false, bands = [] }: Face,
	seed: number,
	said?: Said,
) {
	const flat = (
		[x0, x1]: P,
		[y0, y1]: P,
		z: number,
		of: Of,
		from?: P,
		by = 1,
	) => {
		const first = out.grain.length;
		quad(
			out,
			f,
			[
				[x0, y0, z],
				[x1, y0, z],
				[x1, y1, z],
				[x0, y1, z],
			],
			of,
		);
		if (from)
			for (let k = first; k < out.grain.length; k += 2) {
				out.grain[k] = (out.grain[k]! + from[0]) / by;
				out.grain[k + 1] = (out.grain[k + 1]! + from[1]) / by;
			}
	};
	// (Its ground is drawn as marks are, of which there are none so far up.)
	flat(
		[-w / 2, w / 2],
		[-h / 2, h / 2],
		0,
		lettered(ground, hand, lit, seed),
		[0, 50],
	);
	for (const [k, { y, tint, x }] of bands.entries())
		flat(
			x ?? [-w / 2, w / 2],
			y,
			0.005 + k * 0.004,
			lettered(tint, hand, lit, seed),
			[0, 50],
		);
	for (const [k, line] of arranged(lines, [w, h], said).entries()) {
		const { y, high, many, x = 0 } = line;
		const look = { ground, type: hand, lit };
		const { seed: plain } = lettered(ground, hand, lit, seed);
		if (worded(said, line, f, [w, h], { ...look, seed: plain! })) continue;
		const wide = many * high;
		flat(
			[x - wide / 2, x + wide / 2],
			[y - high / 2, y + high / 2],
			0.013,
			lettered(
				bands.find(
					(it) =>
						y > it.y[0] &&
						y < it.y[1] &&
						(!it.x || (x > it.x[0] && x < it.x[1])),
				)?.tint ?? ground,
				hand,
				lit,
				seed + k * 7,
			),
			[0, 0],
			high,
		);
	}
}
/** A board in a frame round its edge, `deep` from front to back, seen from both sides or from one alone. */
function plate(
	out: Built,
	f: Frame,
	[w, h]: P,
	deep: number,
	own: Face,
	rim: Of,
	seed: number,
	{
		both = true,
		edge = 0.02,
		said,
	}: { both?: boolean; edge?: number; said?: Said | undefined } = {},
) {
	const [a, b, d] = [w / 2, h / 2, deep / 2];
	board(out, f, [-a - edge, -b - edge, -d], [a + edge, -b, d], rim);
	board(out, f, [-a - edge, b, -d], [a + edge, b + edge, d], rim);
	for (const s of [-1, 1])
		board(
			out,
			f,
			[s < 0 ? -a - edge : a, -b, -d],
			[s < 0 ? -a : a + edge, b, d],
			rim,
			{ but: "td" },
		);
	face(out, within(f, [0, 0, d - 0.004]), [w, h], own, seed, said);
	const back = within(f, [0, 0, 0.004 - d], Math.PI);
	if (both) face(out, back, [w, h], own, seed, said);
	else
		quad(
			out,
			back,
			[
				[-a, -b, 0],
				[a, -b, 0],
				[a, b, 0],
				[-a, b, 0],
			],
			{ ...rim, tint: toned(rim.tint, 0.9) },
		);
}

/** The colours that a line's signs have: one for each station, all of them with grey in them. */
const lines: readonly Rgb[] = [
	[0.27, 0.45, 0.36],
	[0.28, 0.41, 0.54],
	[0.62, 0.42, 0.28],
	[0.55, 0.32, 0.32],
	[0.36, 0.48, 0.55],
];
export const lineOf = (seed: number): Rgb =>
	lines[((seed % lines.length) + lines.length) % lines.length]!;
const [WHITE, INK, NAVY, BLACK]: readonly Rgb[] = [
	[0.72, 0.715, 0.685],
	[0.2, 0.2, 0.2],
	[0.22, 0.28, 0.4],
	[0.13, 0.135, 0.14],
];
const wood: Of = { stuff: "timber", tint: [0.42, 0.36, 0.29], seed: 110 };
const steel: Of = { stuff: "iron", tint: [0.55, 0.56, 0.56], seed: 111 };
const cement: Of = { stuff: "concrete", tint: [0.57, 0.565, 0.54], seed: 112 };

const times = {
	brush: "1900",
	enamel: "1950",
	box: "1980",
	band: "now",
} as const satisfies Record<string, Era>;
/** The time that its signs are of: that at which one sees it, or another if it is asked for. */
export const signsOf = ({
	signs,
	seen,
}: Pick<StationAsked, "signs" | "seen">): Era =>
	signs === "none" ? seen : times[signs];

/** How wide and how high the board with the station's name is. */
export const nameBoards = {
	japan: {
		"1900": [1.42, 0.66],
		"1950": [1.2, 0.9],
		"1980": [1.33, 0.75],
		now: [1.75, 0.62],
	},
	west: {
		"1900": [2.16, 0.64],
		"1950": [2.16, 0.64],
		"1980": [2, 0.44],
		now: [2.1, 0.46],
	},
} as const satisfies Record<Land, Record<Era, P>>;
/**
 * The board with the station's name, on its own two feet; the frame's place is on the floor under its middle. Or it hangs: then
 * that is the middle of its upper edge, and the roof is `up` over its left end and its right one.
 */
export function named(
	out: Built,
	f: Frame,
	land: Land,
	seen: Era,
	seed: number,
	said?: Said,
	up?: P,
) {
	const colour = lineOf(seed);
	const size = nameBoards[land][seen];
	const legs = (x: number, high: number, half: number, of: Of, deep = half) => {
		if (up) return;
		for (const s of [-1, 1])
			board(out, f, [s * x - half, 0, -deep], [s * x + half, high, deep], of, {
				but: "d",
			});
	};
	const at = (y: number) => within(f, [0, up ? -size[1] / 2 - 0.02 : y, 0]);
	if (up) rods(out, f, size[0] * 0.38, up, 0.026);
	if (land === "japan" && seen === "1900") {
		// Like the gate of a shrine: two posts, and a beam that lies over them.
		legs(0.8, 2.15, 0.05, wood);
		if (!up)
			board(out, f, [-1.02, 2.15, -0.075], [1.02, 2.24, 0.075], {
				...wood,
				seed: 113,
			});
		plate(
			out,
			at(1.68),
			size,
			0.05,
			{
				ground: WHITE!,
				hand: "brush",
				lines: [
					{ y: 0.08, high: 0.34, many: 3, says: "name" },
					{ y: -0.23, high: 0.11, many: 4, x: -0.4, says: "before" },
					{ y: -0.23, high: 0.11, many: 3, x: 0.42, says: "after" },
				],
			},
			wood,
			seed,
			{ said },
		);
	} else if (land === "japan" && seen === "1950") {
		legs(0.68, 1.95, 0.05, { ...wood, tint: [0.6, 0.58, 0.53] });
		plate(
			out,
			at(1.5),
			size,
			0.045,
			{
				ground: WHITE!,
				hand: "round",
				lines: [
					{ y: 0.21, high: 0.3, many: 3, says: "name" },
					{ y: -0.07, high: 0.12, many: 6, says: "reading" },
					{ y: -0.31, high: 0.13, many: 3, x: -0.33, says: "before" },
					{ y: -0.31, high: 0.13, many: 3, x: 0.33, says: "after" },
				],
				bands: [{ y: [-0.2, -0.185], tint: INK! }],
			},
			{ ...wood, tint: [0.6, 0.58, 0.53] },
			seed,
			{ said },
		);
	} else if (land === "japan" && seen === "1980") {
		legs(0.5, 1.2, 0.035, steel);
		plate(
			out,
			at(1.56),
			size,
			0.2,
			{
				ground: [0.76, 0.76, 0.74],
				hand: "heavy",
				lit: true,
				lines: [
					{ y: 0.12, high: 0.3, many: 3, says: "name" },
					{ y: -0.12, high: 0.1, many: 6, says: "reading" },
					{ y: -0.29, high: 0.1, many: 4, x: -0.38, says: "before" },
					{ y: -0.29, high: 0.1, many: 4, x: 0.38, says: "after" },
				],
				bands: [{ y: [-0.215, -0.195], tint: colour }],
			},
			{ ...steel, tint: [0.62, 0.63, 0.62] },
			seed,
			{ edge: 0.035, said },
		);
	} else if (land === "japan") {
		legs(0.72, 1.3, 0.025, { ...steel, tint: [0.4, 0.41, 0.42] });
		plate(
			out,
			at(1.6),
			size,
			0.055,
			{
				ground: [0.76, 0.765, 0.75],
				hand: "fine",
				lit: true,
				lines: [
					{ y: 0.14, high: 0.24, many: 4, says: "name" },
					{ y: -0.03, high: 0.08, many: 9, says: "reading" },
					{ y: -0.225, high: 0.08, many: 5, x: -0.5, says: "before" },
					{ y: -0.225, high: 0.08, many: 5, x: 0.5, says: "after" },
				],
				bands: [
					{ y: [-0.155, -0.095], tint: colour },
					{ y: [-0.16, -0.09], tint: toned(colour, 0.72), x: [-0.09, 0.09] },
				],
			},
			{ ...steel, tint: [0.35, 0.36, 0.37] },
			seed,
			{ said },
		);
	} else if (seen === "1900" || seen === "1950") {
		// (A long board that is read from a train as it runs in.)
		const of: Of =
			seen === "1900"
				? { stuff: "timber", tint: [0.6, 0.57, 0.5], seed: 114 }
				: cement;
		legs(1.16, seen === "1900" ? 2.5 : 2.3, 0.065, of);
		if (seen === "1900" && !up)
			for (const s of [-1, 1])
				turned(
					out,
					f,
					[s * 1.16, 2.5, 0],
					[
						[0.1, 0],
						[0.1, 0.03],
						[0.045, 0.06],
						[0.07, 0.13],
						[0.045, 0.19],
						[0, 0.23],
					],
					of,
					8,
				);
		plate(
			out,
			at(1.85),
			size,
			0.05,
			{
				ground: seen === "1900" ? [0.16, 0.17, 0.17] : lineOf(seed + 1),
				hand: seen === "1900" ? "heavy" : "round",
				lines: [
					{
						y: seen === "1900" ? 0.06 : 0,
						high: 0.32,
						many: 5,
						says: "name",
					},
					...(seen === "1900"
						? [{ y: -0.23, high: 0.1, many: 9, says: "reading" as const }]
						: []),
				],
			},
			{ stuff: "paint", tint: WHITE!, seed: 115 },
			seed,
			{ edge: 0.035, said },
		);
	} else if (seen === "1980") {
		legs(0.78, 1.49, 0.035, { ...steel, tint: INK! });
		plate(
			out,
			at(1.72),
			size,
			0.04,
			{
				ground: WHITE!,
				hand: "heavy",
				lines: [{ y: 0, high: 0.24, many: 6, says: "name" }],
			},
			{ ...steel, tint: INK! },
			seed,
			{ edge: 0.012, said },
		);
	} else {
		legs(0.85, 1.57, 0.03, { ...steel, tint: [0.42, 0.43, 0.44] });
		plate(
			out,
			at(1.82),
			size,
			0.05,
			{
				ground: NAVY!,
				hand: "fine",
				lit: true,
				lines: [{ y: 0, high: 0.24, many: 6, says: "name" }],
			},
			{ ...steel, tint: [0.42, 0.43, 0.44] },
			seed,
			{ said },
		);
	}
}

/** A small one on a column at `r` from its middle, looking along the frame's z: upright in Japan, across in the West. */
export function onColumn(
	out: Built,
	f: Frame,
	land: Land,
	seen: Era,
	seed: number,
	all?: Said,
) {
	const said = all && nameOf(all);
	if (land === "west") {
		if (seen === "1900") return;
		if (seen === "1950") {
			// A bar over a flat ring.
			const colour = lineOf(seed + 1);
			const ring = (w: number, h: number, z: number, of: Of) => {
				const outline = Array.from({ length: 16 }, (_, k): P => {
					const a = ((k + 0.5) / 16) * 2 * Math.PI;
					const [c, s] = [Math.cos(a), Math.sin(a)];
					return [
						(Math.abs(c) ** 0.6 * Math.sign(c) * w) / 2,
						(Math.abs(s) ** 0.8 * Math.sign(s) * h) / 2,
					];
				});
				swept(
					out,
					f,
					[
						[0, 1.95, z - 0.012],
						[0, 1.95, z],
					],
					outline.map(([x, y]): P => [-x, y]).toReversed(),
					of,
					{ ends: true },
				);
			};
			ring(0.93, 0.26, 0.02, { stuff: "paint", tint: WHITE!, seed: 116 });
			ring(0.88, 0.225, 0.026, { stuff: "paint", tint: colour, seed: 117 });
			face(
				out,
				within(f, [0, 1.95, 0.034]),
				[0.93, 0.115],
				{
					ground: toned(colour, 0.85),
					hand: "round",
					lines: [{ y: 0, high: 0.085, many: 7, says: "name" }],
				},
				seed,
				said,
			);
			return;
		}
		plate(
			out,
			within(f, [0, 2.1, 0.02]),
			[0.62, 0.2],
			0.02,
			{
				ground: seen === "now" ? NAVY! : WHITE!,
				hand: seen === "now" ? "fine" : "heavy",
				lines: [{ y: 0, high: 0.12, many: 4, says: "name" }],
			},
			steel,
			seed,
			{ both: false, edge: 0.008, said },
		);
		return;
	}
	const [w, h] =
		seen === "1900"
			? [0.17, 0.85]
			: seen === "1950"
				? [0.15, 0.75]
				: [0.16, 0.7];
	const ground = seen === "1950" ? NAVY! : WHITE!;
	const many = seen === "now" ? 4 : 3;
	const high = seen === "1900" ? 0.15 : 0.12;
	plate(
		out,
		within(f, [0, 1.75, 0.02]),
		[w!, h!],
		0.02,
		{
			ground,
			hand:
				seen === "1900"
					? "brush"
					: seen === "1950"
						? "round"
						: seen === "1980"
							? "heavy"
							: "fine",
			lit: false,
			lines: said?.name
				? [
						{
							y: seen === "now" ? 0.03 : 0,
							high,
							many: 1,
							says: "name",
							down: true,
						},
					]
				: Array.from({ length: many }, (_, k): Line => ({
						y: (h! * 0.3 * ((many - 1) / 2 - k)) / ((many - 1) / 2 + 0.2),
						high,
						many: 1,
					})),
			bands:
				seen === "now"
					? [{ y: [-h! / 2, -h! / 2 + 0.06], tint: lineOf(seed) }]
					: [],
		},
		seen === "1900" ? wood : steel,
		seed,
		{ both: false, edge: 0.006, said },
	);
}

/** How wide and how high what hangs is; before 1950 there was none. */
export const hangs = {
	way: {
		"1900": undefined,
		"1950": [1.35, 0.3],
		"1980": [2.1, 0.36],
		now: [2.7, 0.34],
	},
	next: {
		"1900": undefined,
		"1950": undefined,
		"1980": [1.75, 0.62],
		now: [1.9, 0.52],
	},
} as const satisfies Record<string, Record<Era, P | undefined>>;
/** Two rods from a board's upper edge at the frame's place, each so far up as the roof is there. */
function rods(out: Built, f: Frame, x: number, up: P, thick: number) {
	for (const [k, s] of [-1, 1].entries())
		swept(
			out,
			f,
			[
				[s * x, up[k]!, 0],
				[s * x, 0, 0],
			],
			rounded(thick, 6),
			steel,
			{ up: [0, 0, 1] },
		);
}
/** What hangs over the way and says where to go: the middle of its upper edge is at the frame's place. */
export function hanging(
	out: Built,
	f: Frame,
	land: Land,
	seen: Era,
	up: P,
	seed: number,
) {
	const size = hangs.way[seen];
	if (!size) return;
	const lit = seen !== "1950" && !(land === "west" && seen === "1980");
	const deep = seen === "1980" && lit ? 0.19 : 0.05;
	const colour = lineOf(seed);
	const own: Face =
		seen === "1950"
			? {
					ground: land === "west" ? lineOf(seed + 1) : WHITE!,
					hand: "round",
					lines: [{ y: 0, high: 0.17, many: 5 }],
				}
			: seen === "1980"
				? {
						ground: land === "west" ? WHITE! : [0.72, 0.65, 0.42],
						hand: "heavy",
						lit,
						lines: [
							{ y: 0.03, high: 0.17, many: 5, x: 0.2 },
							{ y: -0.12, high: 0.06, many: 11, x: 0.2 },
						],
						bands: [
							{
								y: [-0.12, 0.12],
								tint: land === "west" ? INK! : colour,
								x: [-0.95, -0.71],
							},
						],
					}
				: {
						ground: land === "west" ? NAVY! : [0.17, 0.18, 0.19],
						hand: "fine",
						lit,
						lines: [
							{ y: 0.035, high: 0.15, many: 7, x: 0.15 },
							{ y: -0.11, high: 0.055, many: 14, x: 0.15 },
							{ y: 0, high: 0.17, many: 1, x: -1.13 },
						],
						bands: [
							{
								y: [-0.13, 0.13],
								tint: land === "west" ? [0.66, 0.58, 0.34] : colour,
								x: [-1.26, -1],
							},
						],
					};
	const y = -size[1] / 2;
	rods(out, f, size[0] * 0.36, up, 0.022);
	plate(
		out,
		within(f, [0, y, 0]),
		size,
		deep,
		own,
		seen === "1950"
			? { ...wood, tint: [0.5, 0.47, 0.42] }
			: { ...steel, tint: [0.4, 0.41, 0.42] },
		seed,
		{ edge: 0.015 },
	);
}

/** The board that says what comes next: with flaps, or of small lights. */
export function departures(
	out: Built,
	f: Frame,
	seen: Era,
	up: P,
	seed: number,
) {
	const size = hangs.next[seen];
	if (!size) return;
	const dark: Rgb = [0.13, 0.13, 0.135];
	rods(out, f, size[0] * 0.38, up, 0.035);
	const rows = [size[1] * 0.2, -size[1] * 0.14].map((y, k): Line => ({
		y,
		high: 0.13,
		many: 10,
		x: k * 0.02,
	}));
	plate(
		out,
		within(f, [0, -size[1] / 2, 0]),
		size,
		seen === "1980" ? 0.26 : 0.12,
		{
			ground: BLACK!,
			hand: seen === "1980" ? "heavy" : "fine",
			lit: true,
			lines: [
				...rows,
				{ y: size[1] / 2 - 0.045, high: 0.055, many: 12, x: -0.3 },
			],
			bands: [
				{ y: [size[1] / 2 - 0.09, size[1] / 2], tint: lineOf(seed) },
				...(seen === "1980"
					? [{ y: [0.028, 0.034] as P, tint: [0.3, 0.3, 0.3] as Rgb }]
					: []),
			],
		},
		{ ...steel, tint: dark },
		seed,
		{ edge: 0.03 },
	);
}

/** A board over a door, that looks out along +z from the frame's place: the station's name for whoever comes from the street. */
export function titled(
	out: Built,
	f: Frame,
	[w, h]: P,
	land: Land,
	seen: Era,
	seed: number,
	said?: Said,
) {
	const old = seen === "1900";
	const now = seen === "now";
	const own: Face = {
		ground: old
			? land === "west"
				? [0.16, 0.17, 0.17]
				: [0.66, 0.65, 0.61]
			: now && land === "west"
				? NAVY!
				: WHITE!,
		hand: old
			? land === "west"
				? "heavy"
				: "brush"
			: seen === "1950"
				? "round"
				: seen === "1980"
					? "heavy"
					: "fine",
		lit: seen === "1980" || now,
		lines: [{ y: h * 0.07, high: h * 0.58, many: 5, says: "name" }],
		bands:
			old || seen === "1950"
				? []
				: [{ y: [-h / 2, -h * 0.37], tint: lineOf(seed) }],
	};
	plate(out, f, [w, h], 0.07, own, old ? wood : steel, seed, {
		both: false,
		said: said && nameOf(said),
	});
}
