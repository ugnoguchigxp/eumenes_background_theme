/** Windows, doors and the fronts of shops, each for a hole of any size in a wall that looks along +z. */
import {
	bar,
	board,
	quad,
	sheet,
	turned,
	type Built,
	type Frame,
	type Of,
	type P,
	type Rgb,
} from "./pieces";

export type Head = "flat" | "bent" | "arch";
/** A hole: the middle of its foot, and how wide and high it is. */
export type Hole = {
	x: number;
	y: number;
	wide: number;
	high: number;
	head: Head;
};
const ROUND = 10;
const riseOf = ({ wide, head }: Hole) =>
	head === "arch" ? wide / 2 : head === "bent" ? wide * 0.13 : 0;
/** The hole's edge, `out` metres outside of it, from its lower left corner round to the left as seen from before it. */
export function edgeOf(hole: Hole, out = 0, foot = out): P[] {
	const { x, y, wide, high } = hole;
	const half = wide / 2;
	const rise = riseOf(hole);
	const spring = y + high - rise;
	const low: P[] = [
		[x - half - out, y - foot],
		[x + half + out, y - foot],
	];
	if (!rise)
		return [
			...low,
			[x + half + out, y + high + out],
			[x - half - out, y + high + out],
		];
	// (An arc through both springs and the crown.)
	const r = (half * half + rise * rise) / (2 * rise);
	const middle = spring + rise - r;
	const most = Math.asin(Math.min(1, half / r));
	return [
		...low,
		...Array.from({ length: ROUND + 1 }, (_, k): P => {
			const a = most * (1 - (2 * k) / ROUND);
			return [x + Math.sin(a) * (r + out), middle + Math.cos(a) * (r + out)];
		}),
	];
}
/** The band between two edges with as many corners, looking along +z, and its outer side if it stands out of the wall. */
function band(
	out: Built,
	f: Frame,
	outer: readonly P[],
	inner: readonly P[],
	z: number,
	of: Of,
	{ from, open = false }: { from?: number; open?: boolean } = {},
) {
	let gone = 0;
	for (let i = open ? 1 : 0; i < outer.length; i++) {
		const n = (i + 1) % outer.length;
		const [a, b, c, d] = [outer[i]!, outer[n]!, inner[n]!, inner[i]!];
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		quad(
			out,
			f,
			[
				[a[0], a[1], z],
				[b[0], b[1], z],
				[c[0], c[1], z],
				[d[0], d[1], z],
			],
			of,
			{ from: [gone, 0] },
		);
		if (from !== undefined)
			quad(
				out,
				f,
				[
					[b[0], b[1], z],
					[a[0], a[1], z],
					[a[0], a[1], from],
					[b[0], b[1], from],
				],
				of,
				{ from: [gone, 0] },
			);
		gone += long;
	}
}
/** The hole's own sides, from the wall's face back to `z`, the darker the deeper. */
function reveal(
	out: Built,
	f: Frame,
	edge: readonly P[],
	z: number,
	of: Of,
	sill: boolean,
) {
	for (let i = sill ? 0 : 1; i < edge.length; i++) {
		const [a, b] = [edge[i]!, edge[(i + 1) % edge.length]!];
		quad(
			out,
			f,
			[
				[a[0], a[1], 0],
				[b[0], b[1], 0],
				[b[0], b[1], z],
				[a[0], a[1], z],
			],
			of,
			{ open: [0.9, 0.9, 0.5, 0.5] },
		);
	}
}
/** How high the hole is at a place across it. */
function topAt(hole: Hole, x: number) {
	const rise = riseOf(hole);
	const top = hole.y + hole.high;
	if (!rise) return top;
	const half = hole.wide / 2;
	const r = (half * half + rise * rise) / (2 * rise);
	return top - r + Math.sqrt(Math.max(0, r * r - (x - hole.x) ** 2));
}

export type Trim = {
	/** Metres from the wall's face back to the pane. */
	deep: number;
	/** What the wall is of: its thickness shows. */
	wall: Of;
	frame: Rgb;
	/** Panes across and up. */
	panes: P;
	/** What goes round the hole, so wide, and so far out of the wall. */
	round?: Of & { wide: number; out: number };
	sill?: Of;
	/** A stone or a beam over it. */
	lintel?: Of & { high: number; over: number };
	shutters?: Rgb;
	/** Bars of iron, or laths of wood, before it. */
	bars?: Of & { apart: number };
	box?: Rgb;
};
const chanceOf = (n: number) => Math.floor(n * 256) % 256;

/** A window: its pane, its frame and what goes with it. */
export function windowIn(
	out: Built,
	f: Frame,
	hole: Hole,
	trim: Trim,
	chance: () => number,
	pane: "glass" | "paper" = "glass",
) {
	const { deep, wall, frame, panes } = trim;
	const edge = edgeOf(hole);
	const wood: Of = { stuff: "paint", tint: frame, seed: chanceOf(chance()) };
	const back = -deep;
	reveal(out, f, edge, back, trim.round ?? wall, true);
	const inner = edgeOf(hole, -0.055);
	sheet(out, f, inner, [], back, {
		stuff: pane,
		tint: [1, 1, 1],
		seed: chanceOf(chance()),
	});
	band(out, f, edge, inner, back + 0.035, wood);
	const [x0, x1] = [
		hole.x - hole.wide / 2 + 0.05,
		hole.x + hole.wide / 2 - 0.05,
	];
	const thin = 0.026;
	for (let i = 1; i < panes[0]; i++) {
		const x = x0 + ((x1 - x0) * i) / panes[0];
		const wide = panes[0] % 2 === 0 && i === panes[0] / 2 ? 0.055 : thin;
		board(
			out,
			f,
			[x - wide / 2, hole.y + 0.04, back],
			[x + wide / 2, topAt(hole, x) - 0.03, back + 0.03],
			wood,
			{ but: "bd" },
		);
	}
	for (let i = 1; i < panes[1]; i++) {
		const y =
			hole.y +
			((hole.high - riseOf(hole)) * i) /
				(panes[1] - (hole.head === "arch" ? 1 : 0) || 1);
		if (y > hole.y + hole.high - 0.08) continue;
		board(
			out,
			f,
			[x0, y - thin / 2, back],
			[x1, y + thin / 2, back + 0.028],
			wood,
			{ but: "blr" },
		);
	}
	dressed(out, f, hole, trim, chance);
}
/** What goes round a hole, over it and before it. */
function dressed(
	out: Built,
	f: Frame,
	hole: Hole,
	{ round, sill, lintel, shutters, bars, box }: Trim,
	chance: () => number,
) {
	const [left, right, top] = [
		hole.x - hole.wide / 2,
		hole.x + hole.wide / 2,
		hole.y + hole.high,
	];
	const door = hole.y < 0.4 && !sill;
	if (round)
		band(
			out,
			f,
			edgeOf(hole, round.wide, door ? 0 : round.wide),
			edgeOf(hole, 0, 0),
			round.out,
			round,
			{ from: 0, open: door },
		);
	if (sill)
		board(
			out,
			f,
			[left - 0.09, hole.y - 0.09, 0],
			[right + 0.09, hole.y, 0.09],
			sill,
			{ but: "b" },
		);
	if (lintel)
		board(
			out,
			f,
			[left - lintel.over, top, 0],
			[right + lintel.over, top + lintel.high, 0.035],
			lintel,
			{ but: "b" },
		);
	if (shutters) {
		const wide = hole.wide / 2;
		const own: Of = {
			stuff: "slats",
			tint: shutters,
			seed: chanceOf(chance()),
		};
		for (const side of [-1, 1]) {
			const from = side < 0 ? left - wide - 0.05 : right + 0.05;
			board(
				out,
				f,
				[from, hole.y - 0.02, 0.012],
				[from + wide, top - riseOf(hole) * 0.4, 0.05],
				own,
				{ but: "b", laid: true },
			);
		}
	}
	if (bars)
		for (let x = left + bars.apart / 2; x < right; x += bars.apart)
			board(
				out,
				f,
				[x - 0.014, hole.y, -0.05],
				[x + 0.014, topAt(hole, x), -0.02],
				bars,
				{ but: "b" },
			);
	if (box) {
		board(
			out,
			f,
			[left + 0.02, hole.y - 0.02, 0.05],
			[right - 0.02, hole.y + 0.15, 0.24],
			{ stuff: "paint", tint: box },
			{ but: "b" },
		);
		const green: Rgb = [0.34, 0.41, 0.27];
		for (let x = left + 0.1; x < right - 0.05; x += 0.15)
			turned(
				out,
				f,
				[x, hole.y + 0.1, 0.145],
				[
					[0.05, 0],
					[0.11, 0.07],
					[0.1, 0.15],
					[0.02, 0.2],
				],
				{ stuff: "leaves", tint: green, seed: chanceOf(chance()) },
				6,
			);
	}
}

export type DoorKind = "planks" | "panels" | "glazed" | "lattice";
/** A door, shut. */
export function doorIn(
	out: Built,
	f: Frame,
	hole: Hole,
	trim: Trim & { kind: DoorKind; leaf: Rgb },
	chance: () => number,
) {
	const { deep, wall, kind, leaf } = trim;
	const edge = edgeOf(hole);
	const back = -deep;
	reveal(out, f, edge, back, trim.round ?? wall, true);
	const seed = chanceOf(chance());
	const wood: Of = { stuff: "paint", tint: leaf, seed };
	const inner = edgeOf(hole, -0.05, 0);
	band(
		out,
		f,
		edgeOf(hole, 0, 0),
		inner,
		back + 0.04,
		{ stuff: "paint", tint: trim.frame, seed },
		{ open: true },
	);
	const [left, right] = [
		hole.x - hole.wide / 2 + 0.05,
		hole.x + hole.wide / 2 - 0.05,
	];
	const top = hole.y + hole.high - riseOf(hole);
	const two = hole.wide > 1.35;
	if (kind === "planks") {
		sheet(out, f, inner, [], back + 0.01, {
			stuff: "planks",
			tint: leaf,
			seed,
		});
		for (const y of [0.32, top - hole.y - 0.3])
			board(
				out,
				f,
				[left, hole.y + y, back + 0.01],
				[right, hole.y + y + 0.05, back + 0.022],
				{ stuff: "iron", tint: [0.2, 0.2, 0.2] },
				{ but: "b" },
			);
	} else {
		sheet(
			out,
			f,
			inner,
			[],
			back,
			kind === "panels"
				? wood
				: {
						stuff: kind === "lattice" ? "paper" : "glass",
						tint: [1, 1, 1],
						seed,
					},
		);
		const leaves = two ? 2 : 1;
		const wide = (right - left) / leaves;
		for (let k = 0; k < leaves; k++) {
			const [a, b] = [left + k * wide, left + (k + 1) * wide];
			const z = back + 0.03;
			const rails =
				kind === "panels"
					? [0.02, 0.95, top - hole.y - 0.12]
					: [0.02, top - hole.y - 0.12];
			for (const [p, q] of [
				[a, a + 0.1],
				[b - 0.1, b],
			] as const)
				board(
					out,
					f,
					[p, hole.y + 0.01, back],
					[q, topAt(hole, (p + q) / 2) - 0.05, z],
					wood,
					{ but: "bd" },
				);
			for (const y of rails)
				board(
					out,
					f,
					[a + 0.1, hole.y + y, back],
					[b - 0.1, hole.y + y + (y < 0.1 ? 0.24 : 0.11), z],
					wood,
					{ but: "blr" },
				);
			if (kind === "lattice")
				for (let x = a + 0.1; x < b - 0.1; x += 0.075)
					board(
						out,
						f,
						[x, hole.y + 0.26, back],
						[x + 0.022, top - 0.1, back + 0.022],
						wood,
						{ but: "bd" },
					);
			if (kind === "panels")
				for (const [low, high] of [
					[0.34, 0.88],
					[1.13, top - hole.y - 0.2],
				] as const)
					if (high - low > 0.1)
						board(
							out,
							f,
							[a + 0.18, hole.y + low, back],
							[b - 0.18, hole.y + high, back + 0.016],
							wood,
							{ but: "b" },
						);
		}
	}
	const knob = two ? hole.x + 0.07 : right - 0.11;
	board(
		out,
		f,
		[knob - 0.015, hole.y + 0.95, back + 0.01],
		[knob + 0.015, hole.y + 1.12, back + 0.07],
		{ stuff: "iron", tint: [0.33, 0.29, 0.21] },
		{ but: "b" },
	);
	dressed(
		out,
		f,
		{ ...hole },
		{ ...trim, sill: undefined, box: undefined },
		chance,
	);
	if (hole.y > 0.02)
		for (let k = 0; k * 0.17 < hole.y; k++)
			board(
				out,
				f,
				[left - 0.25, 0, 0],
				[right + 0.25, hole.y - k * 0.17, 0.32 * (k + 1)],
				{ stuff: "ashlar", tint: [0.55, 0.53, 0.49], seed: 9 },
				{ but: "bd", laid: true },
			);
}

/** The front of a shop: panes from the knee up to a board with a sign, and a door at one side. */
export function shopIn(
	out: Built,
	f: Frame,
	hole: Hole,
	{
		frame,
		sign,
		marks,
		awning,
		deep,
	}: { frame: Rgb; sign: Rgb; marks: Rgb; awning?: Rgb; deep: number },
	chance: () => number,
) {
	const [left, right, top] = [
		hole.x - hole.wide / 2,
		hole.x + hole.wide / 2,
		hole.y + hole.high,
	];
	const seed = chanceOf(chance());
	const wood: Of = { stuff: "paint", tint: frame, seed };
	const back = -deep;
	const board0 = top - 0.52;
	const doorAt = chance() < 0.5 ? left : right - 1;
	reveal(out, f, edgeOf(hole), back, wood, false);
	sheet(
		out,
		f,
		[
			[left, hole.y],
			[right, hole.y],
			[right, board0],
			[left, board0],
		],
		[],
		back,
		{ stuff: "glass", tint: [1, 1, 1], seed: seed | 1 },
	);
	const upright = (x: number, wide = 0.07) =>
		board(
			out,
			f,
			[x - wide / 2, hole.y, back],
			[x + wide / 2, board0, back + 0.07],
			wood,
			{ but: "bd" },
		);
	for (const x of [left + 0.05, right - 0.05]) upright(x, 0.1);
	const [from, to] = doorAt === left ? [left + 1, right] : [left, right - 1];
	const many = Math.max(1, Math.round((to - from) / 1.25));
	for (let k = 0; k <= many; k++) upright(from + ((to - from) * k) / many);
	board(out, f, [from, hole.y, back], [to, hole.y + 0.48, back + 0.05], wood, {
		but: "bd",
	});
	board(
		out,
		f,
		[from, hole.y + 0.46, back],
		[to, hole.y + 0.52, back + 0.11],
		wood,
		{ but: "b" },
	);
	board(
		out,
		f,
		[doorAt, hole.y, back],
		[doorAt + 1, hole.y + 0.24, back + 0.045],
		wood,
		{ but: "bd" },
	);
	board(
		out,
		f,
		[doorAt, hole.y + 2.08, back],
		[doorAt + 1, hole.y + 2.15, back + 0.05],
		wood,
		{ but: "b" },
	);
	board(
		out,
		f,
		[left - 0.06, board0, back],
		[right + 0.06, top, 0.05],
		{ stuff: "paint", tint: sign, seed },
		{ but: "b" },
	);
	sheet(
		out,
		f,
		[
			[left + 0.25, board0 + 0.08],
			[right - 0.25, board0 + 0.08],
			[right - 0.25, top - 0.08],
			[left + 0.25, top - 0.08],
		],
		[],
		0.054,
		{ stuff: "sign", tint: marks, seed },
	);
	board(out, f, [left - 0.12, top, 0], [right + 0.12, top + 0.08, 0.14], wood, {
		but: "b",
	});
	if (awning) {
		const [a, z0, low] = [top - 0.02, 0.06, top - 0.62];
		const cloth: Of = { stuff: "cloth", tint: awning, seed };
		const z1 = 1.15;
		// (Both sides of it are seen, and its front hangs down a hand's breadth.)
		quad(
			out,
			f,
			[
				[left, low, z1],
				[right, low, z1],
				[right, a, z0],
				[left, a, z0],
			],
			cloth,
		);
		quad(
			out,
			f,
			[
				[right, low, z1],
				[left, low, z1],
				[left, a, z0],
				[right, a, z0],
			],
			cloth,
			{ open: [0.6, 0.6, 0.4, 0.4] },
		);
		quad(
			out,
			f,
			[
				[left, low - 0.2, z1],
				[right, low - 0.2, z1],
				[right, low, z1],
				[left, low, z1],
			],
			cloth,
		);
		quad(
			out,
			f,
			[
				[right, low - 0.2, z1],
				[left, low - 0.2, z1],
				[left, low, z1],
				[right, low, z1],
			],
			cloth,
			{ open: [0.6, 0.6, 0.6, 0.6] },
		);
		for (const x of [left, right])
			bar(out, f, [x, a - 0.05, z0], [x, low, z1], 0.025, 0.025, {
				stuff: "iron",
				tint: [0.24, 0.24, 0.24],
			});
	}
}
/** A lamp on an arm by a door. */
export function lampOn(out: Built, f: Frame, [x, y]: P) {
	const iron: Of = { stuff: "iron", tint: [0.19, 0.19, 0.19] };
	bar(out, f, [x, y + 0.2, 0], [x, y + 0.24, 0.24], 0.025, 0.025, iron);
	turned(
		out,
		f,
		[x, y - 0.13, 0.24],
		[
			[0.03, 0],
			[0.075, 0.03],
			[0.095, 0.25],
			[0, 0.25],
		],
		{ stuff: "lamp", tint: [0.7, 0.68, 0.62] },
		6,
	);
	turned(
		out,
		f,
		[x, y + 0.12, 0.24],
		[
			[0.11, 0],
			[0.1, 0.03],
			[0.02, 0.11],
			[0, 0.13],
		],
		iron,
		6,
	);
}
