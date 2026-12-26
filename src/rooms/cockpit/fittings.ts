/** What is built into a cockpit: the panel under its windows, the consoles, a panel overhead, a cupboard, and the switches on them all. */
import { type Corner, facing } from "../../algorithms/cabins/faces";
import type { Mesh } from "../../algorithms/mesh";
import { createPieces, onItself } from "../../algorithms/rooms/pieces";
import {
	block,
	line,
	meshOf,
	plate,
	post,
	type Solid,
	solid,
	swept,
} from "../../algorithms/solid";
import type { V } from "../../algorithms/vector";
import type { RoomStuff } from "../../parts/rooms/kinds";
import { put } from "../../things/kit/soft";
import { fromUnder } from "../under";
import type { CockpitValues } from "./values";

type Pieces = ReturnType<typeof createPieces<RoomStuff>>;
type Box = readonly [low: V, high: V];
/** Where the wall at the back is, and the way in through it from the cabin. */
export const BACK = -2.3;
export const DOOR = { at: -0.1, wide: 0.76, high: 1.92 } as const;
/** Where the side windows end and those in front begin: from there on whoever looks in from outside sees it. */
export const FRONT = 1.25;
/** The ledge over the panel, by half of how wide the cockpit is: how high, and where it begins. */
const [OVER, EDGE] = [0.86, 1.28] as const;
export const LEDGE = (half: number): Box => [
	[-(half - 0.4), 0, EDGE],
	[half - 0.4, OVER, 1.6],
];
/** What stands between the seats, before the panel. */
export const CONSOLE: Box = [
	[-0.15, 0, 0.86],
	[0.15, 0.6, 1.36],
];
/** What is beside each of the two seats, under the side windows: `g` says on which side. */
export const SIDE = (half: number, g: 1 | -1): Box => {
	const [a, b] = [g * (half - 0.42), g * (half - 0.03)];
	return [
		[Math.min(a, b), 0, -0.2],
		[Math.max(a, b), 0.56, FRONT],
	];
};
/** A cupboard in the corner at the back, as high as a counter. */
export const LOCKER = (half: number): Box => [
	[half - 0.5, 0, -1.95],
	[half - 0.04, 0.92, -0.95],
];
/** The panel from its foot to its top: how high, and how far ahead. */
const FOOT = [0.45, 1.3] as const;
const HEAD = [0.81, 1.39] as const;
const LEANS = Math.atan2(HEAD[1] - FOOT[1], HEAD[0] - FOOT[0]);
const TALL = Math.hypot(HEAD[0] - FOOT[0], HEAD[1] - FOOT[1]);

const lies = (shape: Mesh, grain: 0 | 1 | 2 = 0): Mesh => ({
	...shape,
	extra: { on: onItself(shape, grain) },
});
/** Switches, lights and dials that are the same all over, each kind in a box of its own. */
type Bits = Record<"dark" | "light" | "lit" | "glass" | "metal", Solid>;

/** A place on the panel, as whoever sits before it sees it: to their right, up it, and off it towards them. */
const onPanel = ([x, y, z]: V): V => {
	const [c, s] = [Math.cos(LEANS), Math.sin(LEANS)];
	return [-x, FOOT[0] + y * c + z * s, FOOT[1] + y * s - z * c];
};
/** Rows of small switches, some of them lit, from corner to corner of a field. */
function switches(
	{ light, lit, metal }: Bits,
	[x0, y0, x1, y1]: readonly [number, number, number, number],
	[across, up]: readonly [number, number],
	to: (at: V) => V,
	size = 0.014,
) {
	for (let i = 0; i < across; i++)
		for (let k = 0; k < up; k++) {
			const x = x0 + ((i + 0.5) / across) * (x1 - x0);
			const y = y0 + ((k + 0.5) / up) * (y1 - y0);
			const n = (i * 7 + k * 5) % 9;
			if (n === 4) continue;
			const out = n === 0 ? lit : n % 3 ? light : metal;
			put(
				out,
				() =>
					n % 3 === 1
						? post(out, [x, y, 0], [x, y, size * 1.3], [size * 1.3, size], {
								sides: 8,
								bevel: 0,
							})
						: block(
								out,
								[x - size * 0.6, y - size * 0.45, 0],
								[x + size * 0.6, y + size * 0.45, size * (n ? 0.9 : 0.35)],
								0.001,
							),
				to,
			);
		}
}

/** A screen with something on it that looks like a picture from afar and means nothing: `kind` says which. */
function screen(
	{ dark, glass, lit }: Bits,
	x: number,
	wide: number,
	kind: 0 | 1 | 2,
) {
	const [y0, y1] = [0.06, TALL - 0.055];
	const half = wide / 2;
	put(
		dark,
		() => block(dark, [x - half, y0, 0], [x + half, y1, 0.014], 0.005),
		onPanel,
	);
	const [a, b, c, d] = [
		x - half + 0.016,
		y0 + 0.016,
		x + half - 0.016,
		y1 - 0.016,
	];
	put(glass, () => block(glass, [a, b, 0.01], [c, d, 0.0155], 0.001), onPanel);
	const on = (x0: number, y0: number, x1: number, y1: number) =>
		put(
			lit,
			() =>
				block(
					lit,
					[a + (c - a) * x0, b + (d - b) * y0, 0.0155],
					[a + (c - a) * x1, b + (d - b) * y1, 0.0168],
					0.0002,
				),
			onPanel,
		);
	if (kind === 0) {
		on(0.24, 0.5, 0.76, 0.86);
		on(0.24, 0.3, 0.44, 0.33);
		on(0.56, 0.3, 0.76, 0.33);
		on(0.08, 0.2, 0.13, 0.86);
		on(0.87, 0.2, 0.92, 0.86);
		on(0.24, 0.1, 0.76, 0.14);
	} else if (kind === 1) {
		const many = 28;
		put(
			lit,
			() =>
				swept(
					lit,
					line(
						Array.from({ length: many + 1 }, (_, i): V => {
							const turn = (Math.PI * i) / many;
							return [
								x + Math.cos(turn) * half * 0.66,
								b + (d - b) * (0.2 + 0.58 * Math.sin(turn)),
								0.016,
							];
						}),
					),
					[0.004, 0.002],
					{ up: [0, 0, 1], rows: many, sides: 4 },
				),
			onPanel,
		);
		on(0.495, 0.2, 0.51, 0.72);
		on(0.47, 0.16, 0.53, 0.24);
		on(0.06, 0.88, 0.3, 0.92);
		on(0.74, 0.88, 0.94, 0.92);
	} else
		for (const [i, long] of [0.8, 0.55, 0.68, 0.4, 0.62].entries()) {
			on(0.1, 0.14 + i * 0.16, 0.1 + 0.8 * long, 0.19 + i * 0.16);
			on(0.94, 0.14 + i * 0.16, 0.97, 0.19 + i * 0.16);
		}
}

/** A round dial: a rim, a dark face, a few marks and a hand. */
function dial(
	{ metal, glass, lit }: Bits,
	x: number,
	y: number,
	r: number,
	turn: number,
) {
	put(
		metal,
		() =>
			post(metal, [x, y, 0], [x, y, 0.016], [r * 2, r * 1.94], {
				sides: 20,
				bevel: 0.003,
			}),
		onPanel,
	);
	put(
		glass,
		() =>
			post(glass, [x, y, 0.01], [x, y, 0.0172], [r * 1.68, r * 1.68], {
				sides: 20,
				bevel: 0,
			}),
		onPanel,
	);
	const bar = (by: number, from: number, to: number, wide: number) =>
		put(
			lit,
			() => {
				const [c, s] = [Math.cos(by), Math.sin(by)];
				const at = (far: number, side: number): readonly [number, number] => [
					x + c * far - s * side,
					y + s * far + c * side,
				];
				plate(
					lit,
					[at(from, -wide), at(to, -wide), at(to, wide), at(from, wide)],
					"z",
					[0.0172, 0.0184],
				);
			},
			onPanel,
		);
	for (let i = 0; i < 7; i++)
		bar((-0.25 + (i / 6) * 1.5) * Math.PI, r * 0.62, r * 0.78, r * 0.035);
	bar(turn, -r * 0.14, r * 0.56, r * 0.045);
}

/** What is on the panel, from the middle out. */
function instruments(bits: Bits, { panel, wide }: CockpitValues) {
	const out = wide / 2 - 0.42;
	if (panel === "screens") {
		screen(bits, 0, 0.3, 2);
		for (const g of [-1, 1] as const) {
			screen(bits, g * 0.37, 0.31, 1);
			screen(bits, g * 0.71, 0.31, 0);
		}
	} else {
		let n = 0;
		for (const x of [
			-0.8, -0.665, -0.53, -0.395, -0.26, 0.26, 0.395, 0.53, 0.665, 0.8,
		])
			for (const y of [0.1, 0.24])
				dial(bits, x, y, 0.058, 0.4 + ((n++ * 2.4) % 3.6));
		for (const y of [0.075, 0.18, 0.285])
			for (const x of [-0.09, 0, 0.09])
				dial(bits, x, y, 0.038, 0.4 + ((n++ * 2.4) % 3.6));
	}
	for (const g of [-1, 1])
		switches(
			bits,
			[g * 0.9 + (g > 0 ? 0 : 0.9 - out), 0.05, g > 0 ? out : -0.9, 0.31],
			[Math.max(2, Math.round((out - 0.9) / 0.055)), 5],
			onPanel,
		);
}

/** Two levers side by side, each with a bar across its end for the hand. */
function levers({ light, metal }: Bits) {
	const top = CONSOLE[1][1];
	for (const g of [-1, 1]) {
		const x = g * 0.05;
		swept(
			metal,
			line([
				[x, top - 0.02, 1.2],
				[x, top + 0.07, 1.185],
				[x, top + 0.15, 1.15],
			]),
			[0.014, 0.03],
			{ up: [0, 0, 1], rows: 6, sides: 8 },
		);
		post(
			light,
			[x - 0.042, top + 0.155, 1.147],
			[x + 0.042, top + 0.155, 1.147],
			[0.036, 0.036],
			{ sides: 12, bevel: 0.006 },
		);
	}
}

/** All that is built in, in pieces. */
export function fitted(own: CockpitValues) {
	const out = createPieces<RoomStuff>();
	const half = own.wide / 2;
	const k = half / 1.65;
	const bits: Bits = {
		dark: solid(),
		light: solid(),
		lit: solid(),
		glass: solid(),
		metal: solid(),
	};

	/** Where the ledge ends under the windows, a little outside of the wall there. */
	const rim = [
		[half - 0.27, FRONT],
		[0.735 * k, 1.86],
		[0, 2.03],
		[-0.735 * k, 1.86],
		[-(half - 0.27), FRONT],
	] as const;
	const ledge = solid();
	plate(
		ledge,
		[[-(half - 0.28), EDGE], [half - 0.28, EDGE], ...rim.slice(1, 4)],
		"y",
		[OVER - 0.045, OVER],
		20,
	);
	const pad = half - 0.3;
	swept(
		ledge,
		line([
			[-pad, OVER - 0.024, EDGE],
			[-pad * 0.4, OVER - 0.024, EDGE - 0.012],
			[pad * 0.4, OVER - 0.024, EDGE - 0.012],
			[pad, OVER - 0.024, EDGE],
		]),
		[0.05, 0.05],
		{ up: [0, 1, 0], rows: 16, sides: 10 },
	);
	out.add("ledge", "solid", "rubber-dark", lies(meshOf(ledge)));

	const panel = solid();
	const far = half - 0.35;
	put(
		panel,
		() => block(panel, [-far, 0, -0.03], [far, TALL, 0], 0.004),
		onPanel,
	);
	out.add("panel", "solid", own.trim, lies(meshOf(panel)));
	out.boards("kickboard", "black-steel", [
		[
			[-far, 0, 1.44],
			[far, FOOT[0] + 0.02, 1.46],
		],
	]);
	instruments(bits, own);

	// What stands on the floor: between the seats, beside them, and in the corner at the back.
	const [low, high] = CONSOLE;
	out.boards("console", own.trim, [[low, high]], undefined, 0.012);
	levers(bits);
	const flat =
		(y: number) =>
		([a, b, c]: V): V => [-a, y + c, b];
	switches(bits, [-0.12, 1.26, 0.12, 1.34], [5, 2], flat(high[1]));
	for (const g of [-1, 1]) {
		const side = solid();
		const outline = [
			[half - 0.42, -0.2],
			[half - 0.03, -0.2],
			[half - 0.03, 0.33],
			[half - 0.29, FRONT],
			[half - 0.42, FRONT],
		].map(([x, z]) => [g * x!, z!] as const);
		plate(side, outline, "y", [0, 0.56], 20);
		out.add("side-console", "solid", own.trim, lies(meshOf(side), 2));
		switches(
			bits,
			g > 0
				? [half - 0.39, 0.35, half - 0.28, 0.85]
				: [-(half - 0.28), 0.35, -(half - 0.39), 0.85],
			[2, 8],
			flat(0.56),
		);
	}
	const [from, to] = LOCKER(half);
	const doors = 2;
	const each = (to[2] - from[2]) / doors;
	out.boards("locker", own.lining, [
		[from, [to[0], to[1] - 0.03, to[2]]],
		...Array.from({ length: doors }, (_, i): Box => [
			[from[0] - 0.012, 0.08, from[2] + i * each + 0.012],
			[from[0], to[1] - 0.06, from[2] + (i + 1) * each - 0.012],
		]),
	]);
	out.boards("locker-top", own.trim, [
		[
			[from[0] - 0.025, to[1] - 0.03, from[2]],
			[to[0], to[1], to[2] + 0.02],
		],
	]);
	out.boards(
		"locker-pulls",
		"steel",
		Array.from({ length: doors }, (_, i): Box => {
			const z = from[2] + (i + (i ? 0.16 : 0.84)) * each;
			return [
				[from[0] - 0.03, 0.62, z - 0.007],
				[from[0] - 0.012, 0.76, z + 0.007],
			];
		}),
	);

	/** On the wall behind the first officer's seat, that leans in: fuses, row upon row. */
	const lean = Math.atan2(0.24, 0.94);
	const onWall = ([x, y, z]: V): V => [
		-(half - 0.012) + y * Math.sin(lean) + z * Math.cos(lean),
		0.92 + y * Math.cos(lean) - z * Math.sin(lean),
		-x,
	];
	const board = solid();
	put(
		board,
		() => block(board, [0.55, 0.12, 0], [1.75, 0.86, 0.02], 0.006),
		onWall,
	);
	out.add("fuses", "solid", own.trim, lies(meshOf(board)));
	const off = ([x, y, z]: V) => onWall([x, y, z + 0.02]);
	switches(bits, [0.6, 0.16, 1.7, 0.82], [15, 7], off, 0.018);

	for (const [name, stuff] of [
		["dark", "dark-plastic"],
		["light", "beige-plastic"],
		["lit", own.panel === "dials" ? "lit-dial" : "lit-screen"],
		["glass", own.panel === "dials" ? "black-glass" : "lit-dark"],
		["metal", "steel"],
	] as const)
		if (bits[name].index.length)
			out.add(`fitting-${name}`, "solid", stuff, lies(meshOf(bits[name])));

	overhead(out, own);
	skirt(out, half);
	doorway(out, own);
	return out.all;
}

/** The panel under the ceiling between the seats, and the lamps: of what is overhead one sees the underside alone. */
function overhead(out: Pieces, own: CockpitValues) {
	const bits: Bits = {
		dark: solid(),
		light: solid(),
		lit: solid(),
		glass: solid(),
		metal: solid(),
	};
	const under = 2.2;
	block(bits.dark, [-0.3, under, 0.08], [0.3, under + 0.08, 0.72], 0.01);
	switches(
		bits,
		[-0.27, 0.12, 0.27, 0.68],
		[9, 8],
		([a, b, c]) => [a, under - c, b],
		0.017,
	);
	const glow = solid();
	for (const g of [-1, 1])
		post(glow, [g * 0.5, 2.262, -1.15], [g * 0.5, 2.3, -1.15], [0.24, 0.34], {
			sides: 20,
		});
	for (const [name, stuff, shape] of [
		["dark", own.trim, bits.dark],
		["light", "beige-plastic", bits.light],
		["lit", own.panel === "dials" ? "lit-dial" : "lit-screen", bits.lit],
		["metal", "steel", bits.metal],
		["lamps", "lit-glass", glow],
	] as const)
		out.add(`overhead-${name}`, "wall", stuff, fromUnder(lies(meshOf(shape))));
}

/** Adds a flat face that looks ahead, from corner to corner. */
function upright(
	out: ReturnType<typeof facing>,
	[x0, y0, x1, y1]: readonly [number, number, number, number],
	z: number,
) {
	const corner = (x: number, y: number): Corner => ({
		at: [x, y, z],
		look: [0, 0, 1],
		lies: [x, y, 0],
	});
	out.four([corner(x0, y0), corner(x1, y0), corner(x1, y1), corner(x0, y1)]);
}

/** What whoever looks in through the front sees under the ledge: it looks out, and nobody within sees it. */
function skirt(out: Pieces, half: number) {
	const dark = facing();
	const [far, low, z] = [half - 0.34, -1.5, 1.5];
	upright(dark, [-far, low, far, OVER - 0.04], z);
	out.add("hall-skirt", "wall", "black-steel", dark.mesh());
}

/** The frame of the way in, and on its door a plate to pull it by, that goes with it: of both one sees only the front. */
function doorway(out: Pieces, { trim, doorOpen }: CockpitValues) {
	const { at, wide, high } = DOOR;
	const [a, b] = [at - wide / 2, at + wide / 2];
	const RIM = 0.055;
	const [frame, plate] = [facing(), facing()];
	const front = BACK + 0.004;
	upright(frame, [a - RIM, 0, a, high + RIM], front);
	upright(frame, [b, 0, b + RIM, high + RIM], front);
	upright(frame, [a, high, b, high + RIM], front);
	const edge = a + doorOpen * wide * 0.96;
	upright(plate, [edge + 0.07, 0.94, edge + 0.13, 1.16], BACK - 0.016);
	out.add(
		"door-frame",
		"wall",
		trim === "grey-body" ? "steel" : "grey-body",
		frame.mesh(),
	);
	out.add("door-plate", "wall", "steel", plate.mesh());
}
