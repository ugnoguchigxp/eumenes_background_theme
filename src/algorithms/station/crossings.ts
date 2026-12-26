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
import { concrete, parted, type Style, styleOf } from "./crossing-looks";
import { type Crossing, type Lane, RIM } from "./exits";
import { gallery, THICK } from "./gallery";
import { descending, passage } from "./passages";
import type { Made } from "./roofs";
import { type Era, type Land, paints } from "./values";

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
