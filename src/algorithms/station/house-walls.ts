/** How a station's house looks in each of its styles, and its walls: seen from both sides, with all that goes through them. */
import { edgeOf, type Hole } from "../house/openings";
import {
	board,
	type Frame,
	type Of,
	type P,
	quad,
	type Rgb,
	sheet,
	toned,
	within,
} from "../house/pieces";
import { oblong, swept } from "../house/swept";
import type { V } from "../vector";
import { type House, THICK } from "./house";
import { type Made, PANE } from "./roofs";
import type { Era, Land } from "./values";

export type Look = {
	thick: number;
	outer: Of;
	/** What the wall is of from so high up on, if of something else. */
	upper?: { from: number; of: Of };
	/** Stone round its windows and doors. */
	round?: Of;
	inner: Of;
	/** Boards along the foot of its walls within. */
	dado?: Of;
	/** The frames of its windows, and of what they are. */
	frame: Of;
	window: Omit<Hole, "x"> & { panes: P; each: number };
	roof:
		| {
				kind: "sloped";
				covers: Of;
				pitch: number;
				over: number;
				beams: Rgb;
				chimney?: Of;
		  }
		| { kind: "slab"; over: number; thick: number; edge: Of; under: Of };
	floor: Of;
	ceiling: Of;
	canopy: Of;
};
const paint = (tint: Rgb, seed = 150): Of => ({ stuff: "paint", tint, seed });
export const concrete: Of = {
	stuff: "concrete",
	tint: [0.57, 0.565, 0.545],
	seed: 151,
};
export function lookOf(style: House["style"], land: Land, built: Era): Look {
	const plaster: Of = {
		stuff: "plaster",
		tint: [0.65, 0.635, 0.59],
		seed: 152,
	};
	const tiled: Of = { stuff: "paving", tint: [0.5, 0.49, 0.46], seed: 90 };
	switch (style) {
		case "wood": {
			const old = built === "1900";
			const brown: Rgb =
				land === "west"
					? [0.56, 0.52, 0.43]
					: old
						? [0.36, 0.29, 0.23]
						: [0.47, 0.41, 0.33];
			return {
				thick: THICK.wood,
				outer: { stuff: "siding", tint: brown, seed: 153 },
				upper: {
					from: 2.42,
					of: {
						...plaster,
						tint: old ? [0.68, 0.67, 0.63] : [0.62, 0.6, 0.54],
					},
				},
				inner: paint([0.72, 0.69, 0.6], 182),
				dado: { stuff: "planks", tint: toned(brown, 0.95), seed: 183 },
				frame: paint(
					land === "west"
						? [0.32, 0.38, 0.34]
						: old
							? [0.3, 0.24, 0.19]
							: [0.55, 0.52, 0.45],
					154,
				),
				window: {
					y: 0.85,
					wide: 1.6,
					high: 1.4,
					head: "flat",
					panes: [4, 3],
					each: 2.3,
				},
				roof: {
					kind: "sloped",
					covers: {
						stuff:
							old && land === "japan"
								? "smoked-tile"
								: land === "japan"
									? "flat-tile"
									: "slate",
						tint: old ? [0.35, 0.36, 0.37] : [0.4, 0.39, 0.38],
						seed: 155,
					},
					pitch: 0.5,
					over: 0.75,
					beams: toned(brown, 0.9),
				},
				floor: { ...concrete, seed: 156 },
				ceiling: { stuff: "planks", tint: [0.5, 0.43, 0.34], seed: 157 },
				canopy: { stuff: "timber", tint: brown, seed: 158 },
			};
		}
		case "brick":
			return {
				thick: THICK.brick,
				outer: { stuff: "brick", tint: [0.5, 0.36, 0.31], seed: 159 },
				round: { stuff: "ashlar", tint: [0.62, 0.59, 0.52], seed: 160 },
				inner: paint([0.71, 0.68, 0.58], 182),
				dado: { stuff: "planks", tint: [0.36, 0.4, 0.34], seed: 183 },
				frame: paint([0.62, 0.6, 0.54], 161),
				window: {
					y: 0.85,
					wide: 1.15,
					high: 2.15,
					head: "arch",
					panes: [2, 4],
					each: 2.2,
				},
				roof: {
					kind: "sloped",
					covers: { stuff: "slate", tint: [0.34, 0.35, 0.38], seed: 162 },
					pitch: 0.72,
					over: 0.45,
					beams: [0.56, 0.53, 0.45],
					chimney: { stuff: "brick", tint: [0.47, 0.34, 0.3] },
				},
				floor: { ...tiled, tint: [0.51, 0.45, 0.39] },
				ceiling: { ...plaster, tint: [0.68, 0.67, 0.63] },
				canopy: { stuff: "iron", tint: [0.3, 0.38, 0.33], seed: 163 },
			};
		case "concrete":
			return {
				thick: THICK.concrete,
				outer: {
					stuff: "plaster",
					tint: built === "1950" ? [0.65, 0.625, 0.56] : [0.6, 0.59, 0.56],
					seed: 164,
				},
				inner: paint([0.72, 0.715, 0.68], 182),
				frame: paint(
					built === "1950" ? [0.4, 0.46, 0.44] : [0.55, 0.56, 0.56],
					165,
				),
				window: {
					y: 0.9,
					wide: 1.9,
					high: 2,
					head: "flat",
					panes: [3, 3],
					each: 2.5,
				},
				roof: {
					kind: "slab",
					over: 0.5,
					thick: 0.34,
					edge: { ...concrete, tint: [0.61, 0.6, 0.57] },
					under: plaster,
				},
				floor: tiled,
				ceiling: { ...plaster, tint: [0.68, 0.675, 0.65] },
				canopy: { ...concrete, tint: [0.62, 0.615, 0.59] },
			};
		case "panel":
			return {
				thick: THICK.panel,
				outer: { stuff: "concrete", tint: [0.57, 0.545, 0.49], seed: 166 },
				inner: paint([0.64, 0.63, 0.59], 167),
				frame: paint([0.25, 0.25, 0.25], 168),
				window: {
					y: 1.55,
					wide: 1.55,
					high: 1.15,
					head: "flat",
					panes: [2, 1],
					each: 1.85,
				},
				roof: {
					kind: "slab",
					over: 0.35,
					thick: 0.62,
					edge: paint([0.3, 0.27, 0.24], 169),
					under: paint([0.55, 0.54, 0.5]),
				},
				floor: tiled,
				ceiling: paint([0.66, 0.66, 0.64], 170),
				canopy: paint([0.3, 0.27, 0.24], 169),
			};
		default:
			return {
				thick: THICK.glass,
				outer: paint([0.5, 0.51, 0.51], 171),
				inner: paint([0.56, 0.57, 0.57], 171),
				frame: { stuff: "iron", tint: [0.42, 0.43, 0.44], seed: 172 },
				window: {
					y: 0.08,
					wide: 1.95,
					high: 3.3,
					head: "flat",
					panes: [1, 2],
					each: 2.08,
				},
				roof: {
					kind: "slab",
					over: 1.5,
					thick: 0.24,
					edge: paint([0.64, 0.65, 0.65], 173),
					under: { stuff: "planks", tint: [0.56, 0.47, 0.36], seed: 174 },
				},
				floor: { stuff: "paving", tint: [0.55, 0.545, 0.53], seed: 140 },
				ceiling: { stuff: "planks", tint: [0.58, 0.49, 0.38], seed: 175 },
				canopy: paint([0.64, 0.65, 0.65], 173),
			};
	}
}
export type Opening = Hole & { way?: boolean; panes: P };

/** A wall along the frame's x that looks out along +z, with all that goes through it: seen from both sides. */
export function wall(
	made: Made,
	f: Frame,
	[from, to]: P,
	high: number,
	holes: readonly Opening[],
	look: Look,
) {
	const { shape, panes } = made;
	const { thick, outer, upper, inner, round } = look;
	const top = upper ? upper.from : high;
	/** Its outline, which goes round whatever one walks through. */
	const rect = (low: number, up: number): P[] => [
		[from, low],
		...(low
			? []
			: holes
					.filter((it) => it.way)
					.toSorted((a, b) => a.x - b.x)
					.flatMap(({ x, wide, high: tall }): P[] => [
						[x - wide / 2, 0],
						[x - wide / 2, tall],
						[x + wide / 2, tall],
						[x + wide / 2, 0],
					])),
		[to, low],
		[to, up],
		[from, up],
	];
	const edges = holes.map((it) => edgeOf(it, 0));
	const cut = edges.filter((_, k) => !holes[k]!.way);
	sheet(shape, f, rect(0, top), cut, 0, outer);
	if (upper) {
		sheet(shape, f, rect(top, high), [], 0, upper.of);
		board(
			shape,
			f,
			[from, top - 0.06, 0],
			[to, top + 0.06, 0.035],
			look.frame,
			{ but: "blr" },
		);
	}
	// (From behind left is right.)
	const back = within(f, [0, 0, -thick], Math.PI);
	const turned = (ring: readonly P[]) =>
		ring.map(([x, y]): P => [-x, y]).toReversed();
	sheet(
		shape,
		back,
		turned(rect(0, high)),
		cut.map(turned),
		0,
		inner,
		() => 0.8,
	);
	if (look.dado) {
		const ways = holes.filter((it) => it.way).toSorted((p, q) => p.x - q.x);
		const cuts = [
			from + thick,
			...ways.flatMap(({ x, wide }) => [
				x - wide / 2 - 0.04,
				x + wide / 2 + 0.04,
			]),
			to - thick,
		];
		for (let i = 0; i < cuts.length; i += 2)
			board(
				shape,
				back,
				[-cuts[i + 1]!, 0, 0.001],
				[-cuts[i]!, 0.8, 0.024],
				look.dado,
				{ but: "bd", laid: true, open: 0.8 },
			);
	}
	for (const [k, hole] of holes.entries()) {
		const edge = edges[k]!;
		const stone = round ?? inner;
		for (let i = hole.way ? 1 : 0; i < edge.length; i++) {
			const [a, b] = [edge[i]!, edge[(i + 1) % edge.length]!];
			quad(
				shape,
				f,
				[
					[a[0], a[1], 0],
					[b[0], b[1], 0],
					[b[0], b[1], -thick],
					[a[0], a[1], -thick],
				],
				stone,
				{ open: [0.9, 0.9, 0.6, 0.6] },
			);
		}
		if (round) {
			// (Stones that stand out a little round it, but for its foot.)
			const ring = edgeOf(hole, 0.09, 0);
			const line = [...ring.slice(1), ring[0]!];
			swept(
				shape,
				f,
				line.map(([x, y]): V => [x, y, 0.012]),
				oblong(0.18, 0.05),
				round,
				{ up: [0, 0, 1], ends: true },
			);
			if (!hole.way)
				board(
					shape,
					f,
					[hole.x - hole.wide / 2 - 0.2, hole.y - 0.14, 0],
					[hole.x + hole.wide / 2 + 0.2, hole.y, 0.09],
					round,
					{ but: "b" },
				);
		}
		const z = -thick * 0.45;
		const line = edgeOf(hole, -0.035, hole.way ? 0 : -0.035);
		const ring = hole.way ? [...line.slice(1), line[0]!] : [...line, line[0]!];
		swept(
			shape,
			f,
			ring.map(([x, y]): V => [x, y, z]),
			oblong(0.07, 0.07),
			look.frame,
			{ up: [0, 0, 1] },
		);
		if (hole.way) continue;
		sheet(panes, f, line, [], z, PANE);
		const [x0, x1] = [
			hole.x - hole.wide / 2 + 0.07,
			hole.x + hole.wide / 2 - 0.07,
		];
		const rise = hole.head === "arch" ? hole.wide / 2 : 0;
		const topAt = (x: number) =>
			hole.y +
			hole.high -
			rise +
			Math.sqrt(Math.max(0, rise ** 2 - (x - hole.x) ** 2)) -
			0.05;
		for (let i = 1; i < hole.panes[0]; i++) {
			const x = x0 + ((x1 - x0) * i) / hole.panes[0];
			board(
				shape,
				f,
				[x - 0.016, hole.y + 0.07, z - 0.02],
				[x + 0.016, topAt(x), z + 0.02],
				look.frame,
				{ but: "td" },
			);
		}
		for (let i = 1; i < hole.panes[1]; i++) {
			const y =
				hole.y +
				((hole.high - rise + (rise ? 0.02 : 0)) * i) /
					(hole.panes[1] - (rise ? 1 : 0));
			if (y < hole.y + hole.high - 0.12)
				board(
					shape,
					f,
					[x0, y - 0.016, z - 0.018],
					[x1, y + 0.016, z + 0.018],
					look.frame,
					{ but: "lr" },
				);
		}
	}
}
/** Windows side by side between two places, as many as there is room for. */
export function windows(
	[from, to]: P,
	{ window: { each, panes, ...own } }: Look,
): Opening[] {
	// (Those that go down to the floor stand frame by frame.)
	if (own.y < 0.2) {
		const many = Math.max(1, Math.round((to - from) / each));
		const room = (to - from) / many;
		return Array.from({ length: many }, (_, k) => ({
			...own,
			panes,
			wide: room - 0.13,
			x: from + room * (k + 0.5),
		}));
	}
	const many = Math.floor((to - from - 0.3) / each + 0.12);
	return Array.from({ length: Math.max(0, many) }, (_, k) => ({
		...own,
		panes,
		x: from + ((to - from) * (k + 0.5)) / many,
	}));
}
