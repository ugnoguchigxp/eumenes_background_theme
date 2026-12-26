/** What leads over the rails or under them, as each time built it: bridges with their lanes of stairs, a hall over the rails, and passages. */
import {
	board,
	type Built,
	type Frame,
	frame,
	type Of,
	type P,
	quad,
	type Rgb,
	toned,
	turned,
} from "../house/pieces";
import {
	bow,
	flanged,
	oblong,
	railed,
	ribbon,
	rounded,
	swept,
} from "../house/swept";
import type { V } from "../vector";
import { type Crossing, type Lane, RIM } from "./exits";
import { gallery, THICK, type Walls } from "./gallery";
import type { Made } from "./roofs";
import { type Era, type Land, paints } from "./values";

type Style = {
	/** The walls, the windows and the roof; without them there is a parapet alone. */
	walls: Walls | "lattice" | "slabs";
	girder: "lattice" | "beam";
	pier: "iron" | "rail" | "steel" | "concrete";
	floor: Of;
};
const concrete: Of = {
	stuff: "concrete",
	tint: [0.55, 0.545, 0.525],
	seed: 71,
};
const planks: Of = { stuff: "planks", tint: [0.42, 0.375, 0.32], seed: 72 };
const plain: Of = { stuff: "paint", tint: [0.62, 0.615, 0.59], seed: 73 };
const styleOf = (land: Land, built: Era, paint: Rgb): Style => {
	const steel = {
		stuff: "folded",
		tint: [0.55, 0.57, 0.58],
		seed: 75,
	} as const;
	if (built === "1900")
		return land === "west"
			? { walls: "lattice", girder: "lattice", pier: "iron", floor: planks }
			: {
					walls: {
						of: "boards",
						tint: [0.47, 0.43, 0.36],
						inner: [0.55, 0.52, 0.45],
						paint,
						roof: {
							kind: "gable",
							of: { stuff: "corrugated", tint: [0.45, 0.44, 0.42], seed: 74 },
							under: { stuff: "planks", tint: [0.48, 0.43, 0.36], seed: 76 },
						},
						bay: 1.82,
					},
					girder: "lattice",
					pier: "iron",
					floor: planks,
				};
	if (built === "1950")
		return land === "west"
			? { walls: "slabs", girder: "beam", pier: "concrete", floor: concrete }
			: {
					walls: {
						of: "boards",
						tint: [0.56, 0.53, 0.45],
						inner: [0.6, 0.575, 0.5],
						paint,
						roof: {
							kind: "gable",
							of: { stuff: "corrugated", tint: [0.47, 0.46, 0.45], seed: 74 },
							under: { stuff: "planks", tint: [0.52, 0.48, 0.41], seed: 76 },
						},
						bay: 1.82,
					},
					girder: "beam",
					pier: "rail",
					floor: concrete,
				};
	return {
		walls: {
			of: built === "now" ? "glass" : "sheets",
			tint:
				built === "now"
					? [0.6, 0.605, 0.6]
					: land === "west"
						? toned(paint, 1.05)
						: [0.6, 0.6, 0.575],
			inner: [0.63, 0.625, 0.6],
			paint: built === "now" ? [0.56, 0.57, 0.57] : paint,
			roof: { kind: "flat", of: steel, under: { ...plain, seed: 77 } },
			bay: built === "now" ? 2.4 : 2,
		},
		girder: "beam",
		pier: "steel",
		floor: { stuff: "plaster", tint: [0.5, 0.5, 0.485], seed: 78 },
	};
};

/** Two sets of bars that cross each other between two others, along z at `x`: a girder, or what one looks through beside a way. */
function lattice(
	out: Built,
	f: Frame,
	x: number,
	[from, to]: P,
	[low, high]: P,
	of: Of,
	cell = high - low,
) {
	if (to - from < 0.2) return;
	for (const y of [low, high])
		board(out, f, [x - 0.05, y - 0.035, from], [x + 0.05, y + 0.035, to], of);
	const many = Math.max(1, Math.round((to - from) / cell));
	const w = (to - from) / many;
	for (let k = 0; k <= many * 2; k++)
		for (const way of [-1, 1] as const) {
			// (Each goes from below to above; those at the ends are cut off there.)
			const a = from + (k * w) / 2;
			const b = a + way * w;
			const t = Math.min(1, way > 0 ? (to - a) / w : (a - from) / w);
			if (t < 0.05) continue;
			const y = low + (high - low) * t;
			ribbon(
				out,
				f,
				[
					[x + way * 0.014, low, a],
					[x + way * 0.014, y, a + (b - a) * t],
				],
				0.05,
				[1, 0, 0],
				of,
			);
		}
}

/** A stand that bears a bridge: a column under each side of it, from the ground up to its girders. */
function stand(
	out: Built,
	f: Frame,
	pier: Style["pier"],
	half: number,
	high: number,
	of: Of,
) {
	const many = half > 3 ? 3 : 2;
	const out_ = half - 0.04;
	const xs = Array.from(
		{ length: many },
		(_, k) => -out_ + (2 * out_ * k) / (many - 1),
	);
	for (const x of xs) {
		if (pier === "iron") {
			board(
				out,
				f,
				[x - 0.21, 0, -0.21],
				[x + 0.21, 0.72, 0.21],
				{ ...of, seed: 81 },
				{ but: "d" },
			);
			board(out, f, [x - 0.24, 0.72, -0.24], [x + 0.24, 0.8, 0.24], {
				...of,
				seed: 81,
			});
			turned(
				out,
				f,
				[x, 0.8, 0],
				[
					[0.17, 0],
					[0.17, 0.07],
					[0.135, 0.12],
					[0.095, high - 1.35],
					[0.14, high - 1.3],
					[0.14, high - 1.24],
					[0.1, high - 1.18],
					[0.17, high - 0.98],
					[0.17, high - 0.8],
				],
				of,
				12,
			);
			for (const way of [-1, 1] as const)
				swept(
					out,
					f,
					bow(
						[x, high, way * 0.9],
						[
							[0, 0, -way],
							[0, -1, 0],
						],
						[0.8, 0.95],
						0,
						Math.PI / 2,
						6,
					),
					oblong(0.05, 0.07),
					of,
					{ right: [1, 0, 0] },
				);
		} else if (pier === "rail") {
			for (const z of [-0.16, 0.16])
				swept(
					out,
					f,
					[
						[x, 0, z],
						[x, high, z],
					],
					railed(0.13),
					of,
					{ up: [0, 0, z < 0 ? -1 : 1] },
				);
			for (let y = 0.5; y < high - 0.3; y += 0.9)
				board(out, f, [x - 0.03, y, -0.13], [x + 0.03, y + 0.07, 0.13], of, {
					but: "fb",
				});
			board(
				out,
				f,
				[x - 0.24, 0, -0.34],
				[x + 0.24, 0.24, 0.34],
				{ ...concrete, seed: 82 },
				{ but: "d" },
			);
			for (const way of [-1, 1] as const)
				swept(
					out,
					f,
					bow(
						[x, high, way * 1.2],
						[
							[0, 0, -way],
							[0, -1, 0],
						],
						[1.04, 1.1],
						0,
						Math.PI / 2,
						6,
					),
					railed(0.11),
					of,
					{ right: [way, 0, 0] },
				);
		} else if (pier === "steel") {
			const w = half > 3 ? 0.21 : 0.14;
			board(out, f, [x - w, 0, -w], [x + w, high, w], of, { but: "td" });
			board(
				out,
				f,
				[x - w - 0.09, 0, -w - 0.09],
				[x + w + 0.09, 0.035, w + 0.09],
				of,
				{ but: "d" },
			);
		} else
			board(
				out,
				f,
				[x - 0.19, 0, -0.24],
				[x + 0.19, high, 0.24],
				{ ...concrete, seed: 83 },
				{ but: "td" },
			);
	}
	if (pier === "rail") {
		// (Between the two of them rods cross.)
		for (const s of [-1, 1])
			swept(
				out,
				f,
				[
					[-s * out_, 1.9, 0],
					[s * out_, high - 0.2, 0],
				],
				rounded(0.035, 6),
				of,
				{ up: [0, 0, 1] },
			);
	}
	const head = pier === "concrete" ? { ...concrete, seed: 84 } : of;
	swept(
		out,
		f,
		[
			[-half - 0.12, high - 0.13, 0],
			[half + 0.12, high - 0.13, 0],
		],
		pier === "concrete" ? oblong(0.42, 0.26) : flanged(0.2, 0.26, 0.022, 0.016),
		head,
		{ ends: true },
	);
}

/** Along both sides of an open way at `half` from its middle, in a frame whose -z it goes along: iron bars that cross, or slabs. */
function parapets(
	{ shape }: Made,
	x: number,
	z: P,
	level: number,
	half: number,
	kind: "lattice" | "slabs",
	gaps: readonly [readonly P[], readonly P[]],
	paint: Rgb,
) {
	const f = frame([x, level, 0]);
	const iron: Of = { stuff: "iron", tint: paint, seed: 85 };
	const high = 1.45;
	for (const [k, shut] of gaps.entries()) {
		const at = (k ? 1 : -1) * (half + 0.05);
		const cuts = [z[0], ...shut.flat().toSorted((a, b) => a - b), z[1]];
		for (let i = 1; i < cuts.length; i += 2) {
			const [a, b] = [cuts[i - 1]!, cuts[i]!];
			if (b - a < 0.15) continue;
			if (kind === "lattice") {
				lattice(shape, f, at, [a, b], [0.12, high], iron, 0.42);
				for (const end of [a, b])
					board(
						shape,
						f,
						[at - 0.055, 0, end - 0.055],
						[at + 0.055, high + 0.09, end + 0.055],
						iron,
						{ but: "d" },
					);
			} else {
				board(
					shape,
					f,
					[at - 0.05, 0, a],
					[at + 0.05, high - 0.1, b],
					{ ...concrete, seed: 86 },
					{ but: "td", laid: true },
				);
				board(
					shape,
					f,
					[at - 0.09, high - 0.1, a - 0.02],
					[at + 0.09, high, b + 0.02],
					{ ...concrete, seed: 87 },
					{ laid: true },
				);
				const many = Math.max(1, Math.round((b - a) / 1.9));
				for (let n = 0; n <= many; n++) {
					const m = a + ((b - a) * n) / many;
					board(
						shape,
						f,
						[at - 0.085, 0, m - 0.08],
						[at + 0.085, high - 0.1, m + 0.08],
						{ ...concrete, seed: 88 },
						{ but: "td" },
					);
				}
			}
		}
	}
	for (const [end, turn] of [
		[z[1], 0],
		[z[0], Math.PI],
	] as const) {
		const own = frame([x, level, end], turn);
		const side = half + 0.05;
		if (kind === "slabs") {
			board(
				shape,
				own,
				[-side, 0, -0.05],
				[side, high - 0.1, 0.045],
				{ ...concrete, seed: 89 },
				{ but: "td", laid: true },
			);
			board(
				shape,
				own,
				[-side - 0.045, high - 0.105, -0.095],
				[side + 0.045, high + 0.005, 0.095],
				{ ...concrete, seed: 87 },
				{ laid: true },
			);
		} else
			lattice(
				shape,
				frame([x, level, end], Math.PI / 2),
				0,
				[-side, side],
				[0.12, high],
				iron,
				0.42,
			);
	}
}

/** The bridge itself, or the hall: its floor, what bears it, its walls and its roof. */
function bridge(made: Made, it: Crossing, style: Style, paint: Rgb) {
	const { shape } = made;
	const { x, half, z, level, piers, left, right } = it;
	const hall = it.kind === "over";
	const [thick, deep] = hall ? [0.34, 0.75] : [0.16, 0.5];
	const f = frame([x, level, 0]);
	// (Its last inch is the top step's own.)
	const rim = half + RIM - 0.012;
	const own: P = [z[0] + 0.04, z[1] - 0.04];
	board(shape, f, [-rim, -thick, own[0]], [rim, 0, own[1]], style.floor, {
		but: "d",
		laid: true,
	});
	const iron: Of = { stuff: "iron", tint: paint, seed: 90 };
	const belly: Of =
		style.floor.stuff === "planks"
			? { ...style.floor, tint: toned(style.floor.tint, 0.9) }
			: { stuff: "paint", tint: toned(paint, 0.98), seed: 91 };
	board(
		shape,
		f,
		[-rim, -thick - 0.004, own[0]],
		[rim, -thick - 0.002, own[1]],
		belly,
		{ but: "tlrfb", laid: true },
	);
	const some = hall ? 4 : 2;
	for (let k = 0; k < some; k++) {
		const at = -(rim - 0.11) + (2 * (rim - 0.11) * k) / (some - 1);
		if (style.girder === "lattice")
			lattice(shape, f, at, own, [-thick - deep, -thick - 0.04], iron);
		else {
			swept(
				shape,
				f,
				[
					[at, -thick - deep / 2, own[0]],
					[at, -thick - deep / 2, own[1]],
				],
				flanged(0.2, deep, 0.025, 0.016),
				iron,
				{ ends: true },
			);
			const many = Math.round((z[1] - z[0]) / 1.5);
			for (let n = 1; n < many; n++) {
				const m = z[0] + ((z[1] - z[0]) * n) / many;
				for (const s of [-1, 1])
					board(
						shape,
						f,
						[Math.min(at, at + s * 0.09), -thick - deep + 0.02, m - 0.008],
						[Math.max(at, at + s * 0.09), -thick - 0.02, m + 0.008],
						iron,
						{ but: "td" },
					);
			}
		}
	}
	const cross = Math.round((z[1] - z[0]) / 1.4);
	for (let n = 0; n <= cross; n++) {
		const m = z[0] + 0.05 + ((z[1] - z[0] - 0.1) * n) / cross;
		board(
			shape,
			f,
			[-rim + 0.07, -thick - 0.2, m - 0.04],
			[rim - 0.07, -thick - 0.005, m + 0.04],
			iron,
			{ but: "tlr" },
		);
	}
	for (const [at, y] of piers)
		stand(
			shape,
			frame([x, y, at]),
			style.pier,
			half,
			level - thick - deep - y,
			iron,
		);
	if (typeof style.walls === "string") {
		parapets(made, x, z, level, half, style.walls, [left, right], paint);
		return;
	}
	const far = (own: readonly P[]) =>
		own.map(([a, b]): P => [z[1] - b, z[1] - a]);
	gallery(
		made,
		frame([x, level, z[1]]),
		[
			[0, 0],
			[z[1] - z[0], 0],
		],
		half,
		style.walls,
		[far(left), far(right)],
		{ ends: true, skirt: thick + 0.06, tall: hall ? 1.36 : 1 },
	);
}

/** What stands about a lane that goes up: walls and a roof, and what closes it from below. */
function climbing(
	made: Made,
	lane: Lane,
	crossing: Crossing,
	style: Style,
	paint: Rgb,
) {
	const { shape } = made;
	const { x, y, z, turn, wide, long, rise, line, skirt, parts, level } = lane;
	const f = frame([x, y, z], turn);
	const half = wide / 2 - 0.08;
	const iron: Of = { stuff: "iron", tint: paint, seed: 92 };
	if (typeof style.walls !== "string") {
		// (Before the first steps there is no wall yet: one comes from three sides.)
		gallery(made, f, line, half, style.walls, undefined, {
			from: line[line.length > 2 && line[0]![1] === line[1]![1] ? 1 : 0]![0],
			skirt,
			into: style.walls.roof.kind === "gable" ? crossing.half : 0,
		});
		const belly: Of = {
			stuff: "paint",
			tint: toned(style.walls.tint, 0.95),
			seed: 93,
		};
		for (let i = 1; i < line.length; i++) {
			const [a, b] = [line[i - 1]!, line[i]!];
			const [ya, yb] = [a[1] - skirt, b[1] - skirt];
			if (yb < 0) continue;
			// (Where it would go down into the floor it ends.)
			const t = ya < 0 ? -ya / (yb - ya) : 0;
			const [from, low] = [a[0] + (b[0] - a[0]) * t, Math.max(0, ya)];
			const w = half + THICK;
			quad(
				shape,
				f,
				[
					[w, low, -from],
					[-w, low, -from],
					[-w, yb, -b[0]],
					[w, yb, -b[0]],
				],
				belly,
				{ open: [0.8, 0.8, 0.8, 0.8] },
			);
		}
	}
	if (level < long)
		board(
			shape,
			f,
			[-half, rise - 0.16, -long + 0.006],
			[half, rise - 0.001, -level - 0.015],
			style.floor,
			{ laid: true },
		);
	parted(shape, f, parts, line, iron, style);
	// Halfway up a long one stands on posts.
	const middle = line.length > 2 && line[0]![1] === line[1]![1] ? 1 : 0;
	const [a, b] = [line[middle]!, line[middle + 1]!];
	const at = a[0] + (b[0] - a[0]) * 0.58;
	const high =
		a[1] +
		(b[1] - a[1]) * 0.58 -
		(typeof style.walls === "string" ? 0.42 : skirt);
	if (high > 1.6)
		for (const s of [-1, 1])
			if (style.pier === "iron")
				turned(
					shape,
					f,
					[s * (half - 0.05), 0, -at],
					[
						[0.16, 0],
						[0.16, 0.3],
						[0.09, 0.4],
						[0.075, high - 0.2],
						[0.12, high - 0.1],
						[0.12, high + 0.06],
					],
					iron,
					10,
				);
			else
				board(
					shape,
					f,
					[s * (half - 0.08) - 0.08, 0, -at - 0.08],
					[s * (half - 0.08) + 0.08, high + 0.06, -at + 0.08],
					style.pier === "concrete" ? concrete : iron,
					{ but: "td" },
				);
}
/** The low walls between stairs and an escalator beside them. */
function parted(
	shape: Built,
	f: Frame,
	parts: readonly number[],
	line: readonly P[],
	of: Of,
	style: Style,
) {
	for (const x of parts)
		swept(
			shape,
			f,
			line.map(([far, y], i): V => [
				x,
				y + 0.24,
				-far + (i ? (i === line.length - 1 ? 0.03 : 0) : -0.03),
			]),
			oblong(0.13, 1.4),
			typeof style.walls === "string"
				? of
				: { stuff: "paint", tint: style.walls.inner, seed: 94 },
			{ ends: true },
		);
}

/** Walls that one goes by down there, and round the hole that one goes down through. */
const under = (
	land: Land,
	seen: Era,
): { wall: Of; floor: Of; above: "wall" | "glass" | "iron" } =>
	seen === "1900"
		? {
				wall: {
					stuff: "brick",
					tint: land === "west" ? [0.6, 0.59, 0.54] : [0.47, 0.37, 0.32],
					seed: 95,
				},
				floor: { ...concrete, seed: 96 },
				above: land === "west" ? "iron" : "wall",
			}
		: seen === "1950"
			? {
					wall: { stuff: "plaster", tint: [0.57, 0.555, 0.51], seed: 95 },
					floor: { ...concrete, seed: 96 },
					above: "wall",
				}
			: seen === "1980"
				? {
						wall: { stuff: "paving", tint: [0.59, 0.575, 0.54], seed: 95 },
						floor: { stuff: "paving", tint: [0.48, 0.475, 0.46], seed: 96 },
						above: "wall",
					}
				: {
						wall: { stuff: "paint", tint: [0.64, 0.64, 0.62], seed: 95 },
						floor: { stuff: "paving", tint: [0.52, 0.52, 0.505], seed: 96 },
						above: "glass",
					};
/** How high a passage is inside. */
export const CEILING = 2.6;

function passage(made: Made, it: Crossing, land: Land, seen: Era) {
	const { shape } = made;
	const { x, half, z, level, left, right } = it;
	const { wall, floor } = under(land, seen);
	const f = frame([x, level, 0]);
	const rim = half + RIM;
	const dim = [0.7, 0.7, 0.7, 0.7];
	quad(
		shape,
		f,
		[
			[-rim, 0, z[1]],
			[rim, 0, z[1]],
			[rim, 0, z[0]],
			[-rim, 0, z[0]],
		],
		floor,
		{ open: dim },
	);
	const plaster: Of = { stuff: "plaster", tint: [0.63, 0.625, 0.6], seed: 97 };
	quad(
		shape,
		f,
		[
			[-rim, CEILING, z[0]],
			[rim, CEILING, z[0]],
			[rim, CEILING, z[1]],
			[-rim, CEILING, z[1]],
		],
		plaster,
		{ open: dim },
	);
	for (const [s, gaps] of [
		[-1, left],
		[1, right],
	] as const) {
		const cuts = [z[0], ...gaps.flat().toSorted((a, b) => a - b), z[1]];
		const face = (a: number, b: number, low: number, up: number) => {
			const at = s * rim;
			const four: readonly [V, V, V, V] = [
				[at, low, a],
				[at, low, b],
				[at, up, b],
				[at, up, a],
			];
			quad(
				shape,
				f,
				s < 0 ? [four[1], four[0], four[3], four[2]] : four,
				wall,
				{ from: [a, low], open: dim },
			);
		};
		for (let i = 1; i < cuts.length; i++)
			if (i % 2) face(cuts[i - 1]!, cuts[i]!, 0, CEILING);
	}
	for (const [at, turn] of [
		[z[0], 0],
		[z[1], Math.PI],
	] as const)
		quad(
			shape,
			frame([x, level, at], turn),
			[
				[-rim, 0, 0],
				[rim, 0, 0],
				[rim, CEILING, 0],
				[-rim, CEILING, 0],
			],
			wall,
			{ open: dim },
		);
	for (let at = z[0] + 1.5; at < z[1] - 1; at += 3)
		board(
			shape,
			f,
			[-0.09, CEILING - 0.07, at],
			[0.09, CEILING - 0.01, at + 1.3],
			{ stuff: "lamp", tint: [0.7, 0.7, 0.66], seed: 252 },
		);
}
/** The well that a lane goes down in: its walls from the platform to the passage, and what keeps one from falling into it. */
function descending(made: Made, lane: Lane, land: Land, seen: Era, paint: Rgb) {
	const { shape, panes } = made;
	const { x, y, z, turn, wide, long, rise, line, parts } = lane;
	const f = frame([x, y, z], turn);
	const { wall, floor, above } = under(land, seen);
	const side = wide / 2 - 0.08;
	const edge = wide / 2;
	const [low, high] = [0, rise];
	const deep = [0.55, 0.8, 1, 1];
	for (const s of [-1, 1] as const) {
		const at = s * side;
		const four: readonly [V, V, V, V] = [
			[at, low, 0],
			[at, low, -long],
			[at, high, -long],
			[at, high, 0],
		];
		quad(
			shape,
			f,
			s < 0
				? [four[0], four[1], four[2], four[3]]
				: [four[1], four[0], four[3], four[2]],
			wall,
			{ from: [s < 0 ? 0 : -long, 0], open: s < 0 ? deep : [0.8, 0.55, 1, 1] },
		);
	}
	// Over the passage's mouth, looking up the stairs.
	quad(
		shape,
		f,
		[
			[side, CEILING, 0],
			[-side, CEILING, 0],
			[-side, high, 0],
			[side, high, 0],
		],
		wall,
		{ open: [0.7, 0.7, 1, 1] },
	);
	// (Below, before the first step, the passage's floor goes on.)
	quad(
		shape,
		f,
		[
			[-side, 0.001, 0],
			[side, 0.001, 0],
			[side, 0.001, -Math.min(long, 3)],
			[-side, 0.001, -Math.min(long, 3)],
		],
		floor,
		{ open: [0.6, 0.6, 0.6, 0.6] },
	);
	parted(
		shape,
		f,
		parts,
		line,
		{ stuff: "paint", tint: paint, seed: 94 },
		styleOf(land, seen, paint),
	);
	const top = 1.12;
	const iron: Of = { stuff: "iron", tint: paint, seed: 99 };
	const pale: Of = { ...concrete, tint: [0.6, 0.595, 0.575], seed: 100 };
	if (above === "wall") {
		const body: Of = { ...wall, seed: 101 };
		for (const s of [-1, 1]) {
			const [a, b] = [
				Math.min(s * side, s * edge),
				Math.max(s * side, s * edge),
			];
			board(shape, f, [a, high, -long], [b, high + top, 0], body, {
				but: "d",
				laid: true,
			});
			board(
				shape,
				f,
				[a - 0.03, high + top, -long - 0.03],
				[b + 0.03, high + top + 0.06, 0.03],
				pale,
				{ laid: true },
			);
		}
		board(shape, f, [-side, high, -0.08], [side, high + top, 0], body, {
			but: "dlr",
			laid: true,
		});
		board(
			shape,
			f,
			[-side + 0.03, high + top, -0.11],
			[side - 0.03, high + top + 0.06, 0.03],
			pale,
			{ but: "lr", laid: true },
		);
		return;
	}
	const round: V[] = [
		[-edge + 0.04, high, -long + 0.05],
		[-edge + 0.04, high, -0.04],
		[edge - 0.04, high, -0.04],
		[edge - 0.04, high, -long + 0.05],
	];
	for (const s of [-1, 1]) {
		const [a, b] = [Math.min(s * side, s * edge), Math.max(s * side, s * edge)];
		board(shape, f, [a, high, -long], [b, high + 0.12, 0], pale, {
			but: "d",
			laid: true,
		});
	}
	board(shape, f, [-side, high, -0.08], [side, high + 0.12, 0], pale, {
		but: "dlr",
		laid: true,
	});
	const posts: V[] = [];
	for (let i = 1; i < round.length; i++) {
		const [a, b] = [round[i - 1]!, round[i]!];
		const size = Math.hypot(b[0] - a[0], b[2] - a[2]);
		const many = Math.max(
			1,
			Math.round(size / (above === "glass" ? 1.4 : 0.14)),
		);
		for (let k = i === 1 ? 0 : 1; k <= many; k++)
			posts.push([
				a[0] + ((b[0] - a[0]) * k) / many,
				0,
				a[2] + ((b[2] - a[2]) * k) / many,
			]);
		const inset = (p: V, q: V, t: number): V => [
			p[0] + ((q[0] - p[0]) * t) / size,
			p[1],
			p[2] + ((q[2] - p[2]) * t) / size,
		];
		if (above === "glass") {
			const [p, q] = [inset(a, b, 0.03), inset(b, a, 0.03)];
			quad(
				panes,
				f,
				[p, q, q, p].map(([u, v, w], n): V => [
					u,
					v + (n < 2 ? 0.16 : top - 0.03),
					w,
				]) as unknown as [V, V, V, V],
				{ stuff: "pane", tint: [0.62, 0.67, 0.67], seed: 0 },
			);
		}
	}
	for (const [px, , pz] of posts) {
		const r = above === "glass" ? 0.02 : 0.009;
		board(
			shape,
			f,
			[px - r, high + 0.12, pz - r],
			[px + r, high + top, pz + r],
			iron,
			{ but: "td" },
		);
	}
	for (let i = 1; i < round.length; i++)
		swept(
			shape,
			f,
			[round[i - 1]!, round[i]!].map(([u, v, w]): V => [u, v + top + 0.02, w]),
			above === "glass" ? rounded(0.045, 8) : oblong(0.05, 0.04),
			above === "glass"
				? { stuff: "iron", tint: [0.6, 0.61, 0.61], seed: 102 }
				: iron,
			{ ends: true, smooth: above === "glass" },
		);
}

export function crossed(
	made: Made,
	{
		crossings,
		lanes,
	}: { crossings: readonly Crossing[]; lanes: readonly Lane[] },
	{
		land,
		built,
		seen,
		paint: named,
	}: { land: Land; built: Era; seen: Era; paint: keyof typeof paints },
) {
	const paint = paints[named] as Rgb;
	const style = styleOf(land, built, paint);
	for (const it of crossings)
		if (it.kind === "passage") passage(made, it, land, seen);
		else bridge(made, it, style, paint);
	for (const lane of lanes) {
		if (lane.down) descending(made, lane, land, seen, paint);
		else
			climbing(
				made,
				lane,
				crossings.find((it) => it.kind !== "passage")!,
				style,
				paint,
			);
	}
}
