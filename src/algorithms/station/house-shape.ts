/** A station's house itself: walls that one goes through, seen from both sides, its roof, and in it the gates, the window where tickets are sold, and where one waits. */
import { edgeOf, type Hole } from "../house/openings";
import {
	board,
	type Built,
	type Frame,
	frame,
	type Of,
	type P,
	quad,
	type Rgb,
	sheet,
	toned,
	within,
} from "../house/pieces";
import { sloped } from "../house/roof";
import type { Style } from "../house/styles";
import { oblong, rounded, swept } from "../house/swept";
import { randomOf } from "../random";
import type { V } from "../vector";
import { GROUND, laid } from "./deck";
import { bench } from "./furniture";
import { APRON, type Floor, type House } from "./house";
import { hung, type LampKind } from "./lamps";
import { type Made, PANE } from "./roofs";
import { dial, lineOf, titled } from "./signs";
import type { StationAsked } from "./styles";
import type { Era, Land } from "./values";

type Look = {
	thick: number;
	outer: Of;
	/** What the wall is of from so high up on, if of something else. */
	upper?: { from: number; of: Of };
	/** Stone round its windows and doors. */
	round?: Of;
	inner: Of;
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
const concrete: Of = {
	stuff: "concrete",
	tint: [0.57, 0.565, 0.545],
	seed: 151,
};
function lookOf(style: House["style"], land: Land, built: Era): Look {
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
				thick: 0.16,
				outer: { stuff: "siding", tint: brown, seed: 153 },
				upper: {
					from: 2.42,
					of: {
						...plaster,
						tint: old ? [0.68, 0.67, 0.63] : [0.62, 0.6, 0.54],
					},
				},
				inner: plaster,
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
				thick: 0.36,
				outer: { stuff: "brick", tint: [0.5, 0.36, 0.31], seed: 159 },
				round: { stuff: "ashlar", tint: [0.62, 0.59, 0.52], seed: 160 },
				inner: { ...plaster, tint: [0.62, 0.6, 0.53] },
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
				thick: 0.26,
				outer: {
					stuff: "plaster",
					tint: built === "1950" ? [0.65, 0.625, 0.56] : [0.6, 0.59, 0.56],
					seed: 164,
				},
				inner: { ...plaster, tint: [0.66, 0.655, 0.62] },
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
				thick: 0.18,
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
				thick: 0.12,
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
type Opening = Hole & { way?: boolean; panes: P };

/** A wall along the frame's x that looks out along +z, with all that goes through it: seen from both sides. */
function wall(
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
	const rect = (low: number, up: number): P[] => [
		[from, low],
		[to, low],
		[to, up],
		[from, up],
	];
	const edges = holes.map((it) => edgeOf(it, 0));
	sheet(shape, f, rect(0, top), edges, 0, outer);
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
		edges.map(turned),
		0,
		inner,
		() => 0.8,
	);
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
function windows(
	[from, to]: P,
	{ window: { each, panes, ...own } }: Look,
): Opening[] {
	const many = Math.floor((to - from - 0.3) / each + 0.12);
	return Array.from({ length: Math.max(0, many) }, (_, k) => ({
		...own,
		panes,
		x: from + ((to - from) * (k + 0.5)) / many,
	}));
}

/** What stands across the gate: desks of wood, booths of steel, or machines. The frame's place is on the floor in the middle of the way; one goes through along z. */
function gates(
	out: Built,
	f: Frame,
	room: number,
	land: Land,
	seen: Era,
	seed: number,
) {
	const steel: Of = { stuff: "iron", tint: [0.57, 0.58, 0.58], seed: 176 };
	const wood: Of = { stuff: "planks", tint: [0.43, 0.35, 0.27], seed: 177 };
	const auto = seen === "now";
	const [wide, long, high] = auto
		? [0.22, 1.7, 1.02]
		: seen === "1980"
			? [0.66, 1.2, 1.02]
			: [0.7, 0.95, 1.06];
	const least = 0.72;
	// (The first way is a wide one, for wheels and for luggage.)
	const first = 0.92;
	const many = Math.max(1, Math.floor((room - first) / (wide! + least)));
	const each = (room - first - many * wide!) / Math.max(1, many - 0.001);
	let x = -room / 2 + first;
	for (let k = 0; k < many; k++, x += wide! + each) {
		const [a, b] = [x, x + wide!];
		if (auto) {
			board(out, f, [a, 0, -long! / 2], [b, high!, long! / 2], steel, {
				but: "d",
			});
			board(
				out,
				f,
				[a - 0.012, high! - 0.05, -long! / 2 - 0.012],
				[b + 0.012, high! + 0.03, long! / 2 + 0.012],
				{ stuff: "lettered", tint: lineOf(seed), seed: 224 },
				{ but: "" },
			);
			for (const s of [-1, 1]) {
				const own = within(
					f,
					[(a + b) / 2, 0, (s * long!) / 2],
					s > 0 ? 0 : Math.PI,
				);
				quad(
					out,
					own,
					[
						[-0.07, 0.66, 0.006],
						[0.07, 0.66, 0.006],
						[0.07, 0.8, 0.006],
						[-0.07, 0.8, 0.006],
					],
					{
						stuff: "lettered",
						tint:
							(k + (s > 0 ? 1 : 0)) % 2
								? [0.36, 0.55, 0.44]
								: [0.58, 0.34, 0.31],
						seed: 224,
					},
					{ from: [0, 60] },
				);
			}
			if (land === "west")
				for (const s of [-1, 1])
					board(
						out,
						f,
						[s < 0 ? a - 0.3 : b, 0.35, -0.012],
						[s < 0 ? a : b + 0.3, high! + 0.3, 0.012],
						{ stuff: "paint", tint: [0.55, 0.3, 0.29], seed: 178 },
					);
			continue;
		}
		// A box that whoever looks at the tickets stands in: open above and to one side.
		const of = seen === "1980" ? steel : wood;
		const t = 0.05;
		board(out, f, [a, 0, long! / 2 - t], [b, high!, long! / 2], of, {
			but: "d",
			laid: true,
		});
		board(out, f, [a, 0, -long! / 2 + 0.3], [a + t, high!, long! / 2 - t], of, {
			but: "df",
			laid: true,
		});
		board(out, f, [b - t, 0, -long! / 2 + 0.3], [b, high!, long! / 2 - t], of, {
			but: "df",
			laid: true,
		});
		board(
			out,
			f,
			[a - 0.04, high!, long! / 2 - 0.26],
			[b + 0.04, high! + 0.04, long! / 2 + 0.05],
			{ ...of, stuff: seen === "1980" ? "iron" : "timber" },
		);
		for (const e of [a, b])
			board(
				out,
				f,
				[e - 0.045, high!, -long! / 2 + 0.28],
				[e + 0.045, high! + 0.035, long! / 2 - 0.262],
				{ ...of, stuff: seen === "1980" ? "iron" : "timber" },
			);
	}
}
/** Where tickets are sold: a window in the office's wall with a desk before it, and later machines beside it. The frame looks out of the wall, x along it. */
function tickets(
	made: Made,
	f: Frame,
	long: number,
	look: Look,
	land: Land,
	seen: Era,
	seed: number,
) {
	const { shape } = made;
	const next = randomOf(83, seed);
	const at = long * 0.27;
	board(shape, f, [at - 0.75, 0.94, 0.002], [at + 0.75, 1, 0.3], {
		stuff: "timber",
		tint: [0.46, 0.37, 0.28],
		seed: 179,
	});
	const lit = seen === "1980" || seen === "now";
	const sign = (
		x: number,
		y: number,
		w: number,
		h: number,
		rows: number,
		tint: Rgb,
		many: number,
	) => {
		const hand =
			seen === "1900" ? 0 : seen === "1950" ? 1 : seen === "1980" ? 2 : 3;
		const of = (k: number, own = tint): Of => ({
			stuff: "lettered",
			tint: own,
			seed: (hand + (lit ? 4 : 0)) * 32 + ((seed + k * 5) % 31),
		});
		board(
			shape,
			f,
			[x - w / 2 - 0.03, y - h / 2 - 0.03, 0.002],
			[x + w / 2 + 0.03, y + h / 2 + 0.03, 0.05],
			look.frame,
			{ but: "b" },
		);
		const flat = (
			x0: number,
			x1: number,
			y0: number,
			y1: number,
			z: number,
			own: Of,
			up?: number,
		) => {
			const first = shape.grain.length;
			quad(
				shape,
				f,
				[
					[x0, y0, z],
					[x1, y0, z],
					[x1, y1, z],
					[x0, y1, z],
				],
				own,
				{ from: [0, up ? 0 : 60] },
			);
			if (up)
				for (let i = first; i < shape.grain.length; i++) shape.grain[i]! /= up;
		};
		flat(x - w / 2, x + w / 2, y - h / 2, y + h / 2, 0.055, of(0));
		const high = (h / rows) * 0.52;
		for (let r = 0; r < rows; r++) {
			const mid = y + h / 2 - ((r + 0.5) * h) / rows;
			let from = x - w / 2 + 0.08;
			for (let k = 0; k < many; k++) {
				const marks = Math.min(
					2 + Math.floor(next() * 3),
					Math.floor((w - 0.1) / many / high - 0.3),
				);
				const to = Math.min(x + w / 2 - 0.04, from + marks * high);
				if (to - from > high)
					flat(
						from,
						from + Math.floor((to - from) / high + 1e-6) * high,
						mid - high / 2,
						mid + high / 2,
						0.064,
						of(r * many + k),
						high,
					);
				from += (w - 0.1) / many;
			}
		}
	};
	const pale: Rgb = [0.7, 0.695, 0.66];
	// What it costs to go where, and when the trains go.
	const top = look.window.y + look.window.high > 2.9 ? 2.62 : 2.5;
	sign(
		long * 0.5,
		top,
		Math.min(3.4, long * 0.62),
		0.62,
		3,
		seen === "1980" ? [0.3, 0.4, 0.48] : pale,
		6,
	);
	if (long > 4.6) sign(long * 0.86, 1.5, 0.95, 0.95, 6, pale, 3);
	if (!lit) return;
	const some = Math.max(1, Math.min(3, Math.floor((long * 0.3) / 0.8)));
	for (let k = 0; k < some; k++) {
		const x = long * 0.48 + k * 0.8 + 0.1;
		const body: Of = {
			stuff: "paint",
			tint: seen === "now" ? [0.6, 0.61, 0.61] : [0.52, 0.55, 0.53],
			seed: 180,
		};
		board(shape, f, [x - 0.36, 0, 0.002], [x + 0.36, 1.86, 0.16], body, {
			but: "bd",
		});
		const flat = (x0: number, x1: number, y0: number, y1: number, tint: Rgb) =>
			quad(
				shape,
				f,
				[
					[x + x0, y0, 0.166],
					[x + x1, y0, 0.166],
					[x + x1, y1, 0.166],
					[x + x0, y1, 0.166],
				],
				{ stuff: "lettered", tint, seed: 224 },
				{ from: [0, 60] },
			);
		flat(
			-0.28,
			0.12,
			1.18,
			1.52,
			seen === "now" ? [0.5, 0.58, 0.62] : [0.45, 0.42, 0.33],
		);
		flat(0.17, 0.3, 1.2, 1.5, [0.22, 0.22, 0.22]);
		flat(-0.28, 0.3, 0.84, 0.94, [0.16, 0.16, 0.16]);
		flat(-0.33, 0.33, 1.68, 1.8, lineOf(seed));
	}
	void land;
}

/** Where the lamps in a house hang, and the two at its door. */
export function lampsIn({ wide, deep, high, office, wait, door }: House): V[] {
	const y = Math.min(high - 0.2, 2.9);
	return [
		[(office + wait) / 2, y, -deep * 0.5],
		[(wait + wide / 2) / 2, y, -deep * 0.5],
		[(office - wide / 2) / 2, y, -deep * 0.5],
		[door[0] - 0.2, 2.42, -deep - 0.95],
		[door[1] + 0.2, 2.42, -deep - 0.95],
	];
}
/** What a floor beside the platforms lies on, and the floor. */
export function floored(out: Built, { x, z, y }: Floor, of: Of, wall: Of) {
	laid(out, { x, z }, y, of);
	const f = frame([0, 0, 0]);
	const low = GROUND - 0.02;
	if (y - low < 0.05) return;
	board(out, f, [x[0], low, z[0]], [x[1], y - 0.002, z[1]], wall, {
		but: "td",
		laid: true,
	});
}

export function housedIn(
	made: Made,
	house: House,
	{ land, built, seen, paint: _ }: StationAsked,
	lamp: LampKind | undefined,
	hour: number,
	seed: number,
) {
	const { shape } = made;
	const { style, at, turn, wide, deep, high, gate, door, office, wait } = house;
	const look = lookOf(style, land, built);
	const f = frame(at, turn);
	const [half, t] = [wide / 2, look.thick];
	const head = Math.min(2.38, high - 0.5);
	const through = ([a, b]: P): Opening => ({
		x: (a + b) / 2,
		y: 0,
		wide: b - a,
		high: style === "glass" ? 2.6 : head,
		head: "flat",
		way: true,
		panes: [1, 1],
	});
	const side = (gap: P): Opening[] => [
		...windows([-half + t, gap[0] - 0.25], look),
		through(gap),
		...windows([gap[1] + 0.25, half - t], look),
	];
	wall(made, f, [-half, half], high, side(gate), look);
	const street = within(f, [0, 0, -deep], Math.PI);
	wall(made, street, [-half, half], high, side([-door[1], -door[0]]), look);
	for (const s of [-1, 1])
		wall(
			made,
			within(f, [s * half, 0, s > 0 ? 0 : -deep], (s * Math.PI) / 2),
			[0, deep],
			high,
			windows([t + 0.3, deep - t - 0.3], look),
			look,
		);
	// (Within, the walls at the ends stand between the two long ones: what is behind these nobody sees.)
	quad(
		shape,
		f,
		[
			[-half + t, 0.004, -t],
			[half - t, 0.004, -t],
			[half - t, 0.004, t - deep],
			[-half + t, 0.004, t - deep],
		],
		look.floor,
		{ open: [0.75, 0.75, 0.75, 0.75] },
	);
	for (const [z0, z1, gap] of [
		[0, -t, gate],
		[t - deep, -deep, door],
	] as const)
		quad(
			shape,
			f,
			[
				[gap[0], 0.004, z0],
				[gap[1], 0.004, z0],
				[gap[1], 0.004, z1],
				[gap[0], 0.004, z1],
			],
			look.floor,
		);
	quad(
		shape,
		f,
		[
			[-half + t, high - 0.01, t - deep],
			[half - t, high - 0.01, t - deep],
			[half - t, high - 0.01, -t],
			[-half + t, high - 0.01, -t],
		],
		look.ceiling,
		{ open: [0.7, 0.7, 0.7, 0.7] },
	);

	roofed(made, f, look, house, seed);

	// The office, behind its own wall, and those who sell tickets behind a pane.
	const own = within(f, [office, 0, -t], Math.PI / 2);
	const long = deep - 2 * t;
	const window: Opening = {
		x: long * 0.27,
		y: 1,
		wide: 1.1,
		high: 0.85,
		head: "flat",
		panes: [2, 1],
	};
	const plain: Look = {
		...look,
		thick: 0.12,
		outer: look.inner,
		upper: undefined,
		round: undefined,
	};
	wall(made, own, [0, long], high - 0.02, [window], plain);
	tickets(made, own, long, look, land, seen, seed);
	gates(
		shape,
		within(f, [(gate[0] + gate[1]) / 2, 0, -t - 1.3]),
		gate[1] - gate[0] + 0.5,
		land,
		seen,
		seed,
	);
	// Benches along the wall at the other end, and along the one to the street.
	const room = half - t - wait;
	if (deep > 5.5 && room > 1.6)
		bench(
			shape,
			within(f, [half - t - 0.42, 0.004, -deep / 2], -Math.PI / 2),
			land,
			seen,
			seed,
		);
	if (room > 2.7)
		for (let k = 0; k < Math.floor((room - 0.7) / 2.5); k++)
			bench(
				shape,
				within(f, [wait + 1.35 + k * 2.5, 0.004, t - deep + 0.4]),
				land,
				seen,
				seed + k,
			);
	if (lamp)
		for (const [k, [x, y, z]] of lampsIn(house).entries())
			hung(
				shape,
				within(f, [x, y, z]),
				lamp,
				(k < 3 ? high : 2.72) - y,
				lamp === "strip" ? 1.2 : 0.6,
				look.canopy.tint,
			);

	porch(made, street, look, door, seen, style);
	titled(
		shape,
		within(street, [
			0,
			style === "glass" ? high - 0.45 : 3.02,
			style === "glass" ? 0.1 : 1.36,
		]),
		[Math.min(3.4, door[1] - door[0]), 0.5],
		land,
		seen,
		seed,
	);
	const [x, y, r] = [-(door[1] + door[0]) / 2, high - 0.42, 0.34];
	if (style === "concrete" && built === "1950")
		tower(made, street, look, half, high, hour, land);
	else if (style === "brick") {
		// (A clock in its gable's place, over the door.)
		const own = within(street, [x, Math.min(y + 0.1, high - 0.42), 0.04]);
		board(
			shape,
			own,
			[-r - 0.05, -r - 0.05, -0.04],
			[r + 0.05, r + 0.05, 0.02],
			look.frame,
			{ but: "b" },
		);
		dial(shape, own, r, 0.02, false, hour);
	}
}
function roofed(
	made: Made,
	f: Frame,
	look: Look,
	{ wide, deep, high }: House,
	seed: number,
) {
	const { shape } = made;
	const { roof, outer, upper } = look;
	const half = wide / 2;
	if (roof.kind === "sloped") {
		const style = {
			roof: {
				pitch: roof.pitch,
				over: roof.over,
				stuff: roof.covers.stuff,
				tints: [roof.covers.tint],
				kinds: ["eaves"],
			},
			window: { head: "flat" },
			has: { ends: roof.beams, ...(roof.chimney && { chimney: roof.chimney }) },
		} as unknown as Style;
		const next = randomOf(89, seed);
		sloped(
			shape,
			f,
			{
				half,
				deep,
				top: high,
				kind: "eaves",
				covers: roof.covers,
				wall: upper?.of ?? outer,
				style,
				attic: { deep: 0.1, wall: outer, frame: roof.beams, panes: [1, 1] },
				left: true,
				right: true,
			},
			() => 0.3 + 0.4 * next(),
		);
		return;
	}
	const { over, thick, edge, under } = roof;
	board(
		shape,
		f,
		[-half - over, high, -deep - over],
		[half + over, high + thick, over],
		edge,
		{ but: "d", laid: true },
	);
	quad(
		shape,
		f,
		[
			[-half - over, high, -deep - over],
			[half + over, high, -deep - over],
			[half + over, high, over],
			[-half - over, high, over],
		],
		under,
		{ open: [0.8, 0.8, 0.8, 0.8] },
	);
	// What lies on a flat roof is of felt.
	quad(
		shape,
		f,
		[
			[-half - over + 0.12, high + thick + 0.004, over - 0.12],
			[half + over - 0.12, high + thick + 0.004, over - 0.12],
			[half + over - 0.12, high + thick + 0.004, 0.12 - deep - over],
			[-half - over + 0.12, high + thick + 0.004, 0.12 - deep - over],
		],
		{ stuff: "asphalt", tint: [0.43, 0.43, 0.42], seed: 181 },
	);
}
/** The roof over the door to the street, on two posts or out of the wall. */
function porch(
	{ shape }: Made,
	f: Frame,
	look: Look,
	door: P,
	seen: Era,
	style: House["style"],
) {
	if (style === "glass") return;
	const [a, b] = [-door[1] - 0.8, -door[0] + 0.8];
	const { canopy } = look;
	const out = APRON - 0.45;
	const [y, thick] = [2.72, style === "concrete" ? 0.2 : 0.14];
	board(shape, f, [a, y, 0.002], [b, y + thick, out], canopy, {
		but: "b",
		laid: true,
	});
	if (style === "concrete" || style === "panel") return;
	for (const x of [a + 0.12, b - 0.12]) {
		const at: V = [x, 0, out - 0.14];
		if (style === "wood")
			board(
				shape,
				f,
				[at[0] - 0.065, 0, at[2] - 0.065],
				[at[0] + 0.065, y, at[2] + 0.065],
				canopy,
				{ but: "td" },
			);
		else
			swept(shape, f, [at, [at[0], y, at[2]]], rounded(0.12, 8), canopy, {
				up: [1, 0, 0],
				smooth: true,
			});
	}
	void seen;
}
/** A tower beside the door with a clock on each of its sides. */
function tower(
	{ shape }: Made,
	f: Frame,
	look: Look,
	half: number,
	high: number,
	hour: number,
	land: Land,
) {
	const w = land === "west" ? 1.15 : 0.95;
	const x = half - w - 0.6;
	const top = high + (land === "west" ? 5.2 : 2.7);
	const of = look.outer;
	board(shape, f, [x - w, high + 0.35, -2 * w - 0.4], [x + w, top, -0.4], of, {
		but: "d",
		laid: true,
	});
	board(
		shape,
		f,
		[x - w - 0.14, top, -2 * w - 0.54],
		[x + w + 0.14, top + 0.18, -0.26],
		look.canopy,
	);
	for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
		dial(
			shape,
			within(
				within(f, [x, top - 0.95, -w - 0.4]),
				[Math.sin(turn) * w, 0, Math.cos(turn) * w],
				turn,
			),
			0.62,
			0.002,
			false,
			hour,
		);
}
