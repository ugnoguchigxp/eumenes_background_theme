/**
 * What is in a computer, as one sees it through a side that is open or of glass. It is made for a case that stands upright
 * and is open at -x: its board is on the wall at +x, what is plugged in from behind is at -z.
 */
import {
	block,
	type Flat,
	line,
	post,
	raised,
	type Solid,
	swept,
} from "../../algorithms/solid";
import { clamp, type V } from "../../algorithms/vector";
import type { StuffName } from "../../parts/household/kinds";
import { DEEP, fan, HOLE } from "./fans";
import { cord, type Heap, patch, ringOf, roundOf, sheet, toLeft } from "./heap";
import { shineOf, type Shine } from "./shine";

/** The room in a case: from its open side to the wall that the board is on, from its floor up, and from behind to its front. */
type Room = { low: V; high: V };
type Fitted = {
	/** As it was in the nineties: a green board with cards across it, a box for the power above and grey ribbons. */
	old: boolean;
	cooling: "air" | "water";
	card: "across" | "upright" | "none";
	shine: Shine;
	/** Its own power supply is under a cover at the foot. */
	shroud: boolean;
	/** Metres at the front of the wall with the board that something else is on. */
	taken: number;
};

/** Cords from place to place, side by side: `apart`, the way from one to the next. */
function cords(
	into: Heap,
	colours: readonly StuffName[],
	places: readonly V[],
	apart: V,
	thick: number,
	rows = 4,
) {
	for (const [i, stuff] of colours.entries()) {
		const by = i - (colours.length - 1) / 2;
		const way = line(
			places.map((p): V => [
				p[0] + apart[0] * by,
				p[1] + apart[1] * by,
				p[2] + apart[2] * by,
			]),
			8,
		);
		cord(
			into.of(stuff),
			Array.from({ length: rows + 1 }, (_, k) => way(k / rows)),
			thick,
		);
	}
}

/** Fills the room. The box called "shine" has all that shines in it. */
export function innards(into: Heap, { low, high }: Room, fitted: Fitted) {
	if (fitted.old) before(into, { low, high }, fitted);
	else now(into, { low, high }, fitted);
}

function now(
	into: Heap,
	{ low, high }: Room,
	{ cooling, card, shine, shroud, taken }: Fitted,
) {
	const [wide, tall, deep] = [0, 1, 2].map((k) => high[k]! - low[k]!) as [
		number,
		number,
		number,
	];
	const lit = into.of(shineOf(shine), "shine");
	const cover = shroud ? Math.min(0.092, tall * 0.24) : 0;
	const water = cooling === "water";
	const over = water ? 0.056 : 0.012;
	const [bh, bd] = [
		Math.min(0.3, tall - cover - over - 0.012),
		Math.min(0.244, deep - 0.05, deep - 0.01 - taken),
	];
	const top = high[1] - over;
	/** The face of the board, and how much room there is before it. */
	const face = high[0] - 0.008;
	const room = face - low[0] - 0.006;
	/** A box on the board: from here to there across it from behind and down it, so far out. */
	const on = (
		stuff: StuffName,
		[a, b]: readonly [number, number],
		[c, d]: readonly [number, number],
		out: number,
		bevel = 0.001,
	) =>
		block(
			into.of(stuff),
			[face, top - bh * d, low[2] + 0.008 + bd * c],
			[face - Math.min(out, room), top - bh * b, low[2] + 0.008 + bd * a],
			bevel,
			["+x"],
		);
	block(
		into.of("circuit-dark"),
		[face, top - bh, low[2] + 0.008],
		[high[0], top, low[2] + 0.008 + bd],
		0,
		["+x"],
	);
	on("graphite", [0, 0.03], [0.17, 0.44], 0.042, 0.004);
	on("pan", [0.2, 0.02], [0.52, 0.09], 0.03, 0.002);
	on("pan", [0.2, 0.52], [0.74, 0.57], 0.012, 0);
	on("pan", [0.2, 0.74], [0.6, 0.8], 0.01, 0);
	on("graphite", [0.66, 0.66], [0.94, 0.9], 0.014, 0);
	on("well", [0.92, 0.26], [0.97, 0.45], 0.012, 0);
	for (let i = 0; i < 4; i++) {
		const a = 0.68 + 0.05 * i;
		on("graphite", [a, 0.06], [a + 0.026, 0.5], 0.036, 0);
		const z = low[2] + 0.008 + bd * (a + 0.013);
		const out = face - Math.min(0.0385, room);
		block(
			lit,
			[out + 0.003, top - bh * 0.49, z - 0.003],
			[out, top - bh * 0.07, z + 0.003],
			0,
			["+x"],
		);
	}
	const middle: V = [face, top - bh * 0.29, low[2] + 0.008 + bd * 0.42];
	/** The fins on the board, and a card that stands before it: under those, or, if there is no room, so that they end behind it. */
	const fins = [Math.min(0.125, bh * 0.46), Math.min(0.05, bd * 0.24)] as const;
	const upright = {
		high: Math.min(0.125, tall - cover - 0.02),
		thick: clamp(room * 0.3, DEEP + 0.008, 0.045),
		front: low[0] + Math.max(0.01, room * 0.12),
	};
	const under = middle[1] - (water ? 0.033 : fins[0] / 2) - 0.004;
	const foot = Math.max(
		low[1] + cover + 0.012,
		Math.min(top - bh * 0.6 - upright.high * 0.75, under - upright.high),
	);
	const clear =
		card === "upright" && foot + upright.high > under
			? face - upright.front - upright.thick - 0.004
			: room;
	const rings = ["shine", shineOf(shine)] as const;
	const ringed = shine === "none" ? {} : { lit: rings };
	const at: Laid = { low, high, face, room, top, bh, bd, middle, lit, ringed };
	if (water) watered(into, at, clear);
	else finned(into, at, fins, clear);
	if (card === "across") lying(into, at, low[1] + cover);
	if (card === "upright") standing(into, at, foot, upright);
	if (cover) {
		block(
			into.of("black-steel"),
			[low[0] + 0.004, low[1], low[2] + 0.001],
			[high[0], low[1] + cover, high[2] - 0.002],
			0,
		);
	}
	// The thick cord to the board, and the fan that blows out behind.
	const z = low[2] + 0.008 + bd;
	if (high[2] - z > 0.05)
		cords(
			into,
			["foot", "rubber-dark", "foot", "rubber-dark"],
			[
				[face - 0.012, top - bh * 0.35, z - 0.012],
				[face - 0.03, top - bh * 0.35, z + 0.004],
				[face - 0.022, top - bh * 0.37, z + 0.026],
				[high[0] - 0.002, top - bh * 0.42, z + 0.034],
			],
			[0, 0.008, 0],
			0.007,
			3,
		);
	const size = Math.min(0.12, wide - 0.012, tall * 0.4);
	fan(
		into,
		size,
		([a, b, c]) => [
			(low[0] + high[0]) / 2 - 0.004 + a,
			high[1] - over - size / 2 + 0.004 + b,
			low[2] + 0.027 + c,
		],
		ringed,
	);
}

/** The board, and the room there is before it. */
type Laid = Room & {
	face: number;
	room: number;
	/** Its upper edge, and how high and how deep it is. */
	top: number;
	bh: number;
	bd: number;
	/** Where the middle of what is cooled is, on its face. */
	middle: V;
	lit: Solid;
	/** What the fans are told of their light. */
	ringed: { lit?: readonly [name: string, stuff: StuffName] };
};
/** Water: a pump on the board, a cooler under the roof with a fan under each part of it, and two hoses. No further out than is `clear`. */
function watered(
	into: Heap,
	{ low, high, face, room, middle, lit }: Laid,
	clear: number,
) {
	const [wide, deep] = [high[0] - low[0], high[2] - low[2]];
	const out = Math.min(0.055, room * 0.6, clear);
	post(
		into.of("graphite"),
		[face, middle[1], middle[2]],
		[face - out, middle[1], middle[2]],
		[0.066, 0.064],
		{ sides: 20, bevel: 0.002 },
	);
	into.moved(
		() => {
			sheet(
				lit,
				[ringOf([0, 0], 0.028, 20), ringOf([0, 0], 0.022, 20)],
				0.0006,
			);
		},
		toLeft([face - out, middle[1], middle[2]]),
	);
	// The cooler under the roof, with a fan under each part of it, and two hoses down to the pump.
	const long = Math.min(0.37, deep - 0.05);
	const across = Math.min(0.12, wide - 0.012);
	const x = (low[0] + high[0]) / 2;
	const front = high[2] - 0.02;
	const roof = high[1] - 0.002;
	block(
		into.of("graphite"),
		[x - across / 2, roof - 0.024, front - long],
		[x + across / 2, roof, front],
		0.001,
	);
	const many = Math.max(1, Math.round((long - 0.02) / 0.12));
	const each = (long - 0.01) / many;
	for (let i = 0; i < many; i++) {
		const z = front - 0.005 - each * (i + 0.5);
		block(
			into.of("dark-plastic"),
			[x - across / 2, roof - 0.05, z - each / 2 + 0.001],
			[x + across / 2, roof - 0.0245, z + each / 2 - 0.001],
			0.001,
		);
		const side = x - across / 2 - 0.0005;
		into.moved(
			() => patch(lit, [-each * 0.42, -0.0025], [each * 0.42, 0.0025], 0),
			toLeft([side, roof - 0.037, z]),
		);
	}
	for (const s of [0, 1]) {
		const from: V = [
			face - out * 0.7,
			middle[1] + 0.02,
			middle[2] + 0.02 + 0.016 * s,
		];
		const to: V = [x + 0.02 - 0.04 * s, roof - 0.02, front - 0.012];
		const bow = Math.max(low[0] + 0.02, from[0] - 0.05 - 0.012 * s);
		swept(
			into.of("rubber-dark"),
			line(
				[
					from,
					[bow, from[1] + 0.03, from[2] + 0.05],
					[bow + 0.004, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2 + 0.035],
					[to[0], to[1] - 0.05, to[2] + 0.002],
					to,
				],
				10,
			),
			[0.011, 0.011],
			{ rows: 12, sides: 7, even: 0.5 },
		);
	}
}
/** Air: a stack of fins so high and so deep, and the fan before it. */
function finned(
	into: Heap,
	{ face, middle, ringed }: Laid,
	[h, d]: Flat,
	clear: number,
) {
	// A stack of fins, and the fan before it.
	const out = Math.min(0.155, clear);
	const many = Math.max(4, Math.floor((out - 0.04) / 0.009));
	const step = (out - 0.04) / many;
	for (let i = 0; i < many; i++) {
		const x = face - 0.038 - step * i;
		block(
			into.of("alu"),
			[x, middle[1] - h / 2, middle[2] - d / 2],
			[x - step * 0.34, middle[1] + h / 2, middle[2] + d / 2],
			0,
		);
	}
	for (const s of [-1, 1])
		for (const t of [-0.6, 0.6]) {
			const [y, z] = [middle[1] + s * h * 0.3, middle[2] + t * d * 0.5];
			cord(
				into.of("copper"),
				[
					[face, y, z],
					[face - out + 0.002, y, z],
				],
				0.007,
			);
		}
	if (out > 0.075)
		fan(
			into,
			Math.min(h, out - 0.03),
			([a, b, c]) => [
				face - 0.034 - Math.min(h, out - 0.03) / 2 + a,
				middle[1] + b,
				middle[2] + d / 2 + 0.0255 + c,
			],
			ringed,
		);
}
/** A graphics card across the board, and its cords down to the `floor`. */
function lying(
	into: Heap,
	{ low, high, face, room, top, bh, lit }: Laid,
	floor: number,
) {
	const long = Math.min(0.3, high[2] - low[2] - 0.06);
	const z = low[2] + 0.012;
	const y = top - bh * 0.6;
	const [out, thick] = [
		Math.min(0.128, room - 0.004),
		Math.min(0.05, bh * 0.2),
	];
	block(
		into.of("dark-plastic"),
		[face - 0.004, y - thick, z],
		[face - out, y - 0.003, z + long],
		0.005,
	);
	block(
		into.of("steel"),
		[face - 0.002, y - 0.003, z],
		[face - out - 0.001, y, z + long * 0.97],
		0,
	);
	into.moved(
		() => {
			patch(lit, [0.03, -thick * 0.42], [long * 0.5, -thick * 0.3], 0);
			patch(
				into.of("steel"),
				[long * 0.62, -thick * 0.62],
				[long * 0.9, -thick * 0.36],
				0,
			);
		},
		toLeft([face - out - 0.0006, y, z]),
	);
	const plug = z + long * 0.72;
	if (room > out + 0.01)
		cords(
			into,
			["rubber-dark", "foot", "rubber-dark"],
			[
				[face - out + 0.012, y - 0.012, plug],
				[Math.max(low[0] + 0.012, face - out - 0.02), y - 0.004, plug],
				[
					Math.max(low[0] + 0.012, face - out - 0.022),
					y - thick - 0.03,
					plug + 0.03,
				],
				[face - out + 0.03, floor, plug + 0.05],
			],
			[0, 0, 0.007],
			0.006,
		);
}
/** One that stands before the board on its `foot`. */
function standing(
	into: Heap,
	{ low, high, ringed }: Laid,
	foot: number,
	{ high: h, thick, front }: Record<"high" | "thick" | "front", number>,
) {
	const long = Math.min(0.3, high[2] - low[2] - 0.06);
	const z = low[2] + 0.012;
	// Its fans look out at the side, each in a hole of its cover.
	const many = long > 0.24 ? 3 : 2;
	const size = Math.min(h * 0.9, long / many - 0.004);
	const middles = Array.from(
		{ length: many },
		(_, i) => (long / many) * (i + 0.5),
	);
	const dark = into.of("dark-plastic");
	block(
		dark,
		[front + DEEP, foot, z],
		[front + thick, foot + h, z + long],
		0.001,
	);
	into.moved(
		() =>
			raised(
				dark,
				[
					roundOf([long / 2, h / 2], [long, h], 0.008, 2),
					...middles.map((at) => ringOf([at, h / 2], size * HOLE, 20)),
				],
				[-DEEP - 0.001, 0],
				{ flush: true },
			),
		toLeft([front, foot, z]),
	);
	for (const at of middles)
		fan(into, size, toLeft([front, foot + h / 2, z + at]), {
			...ringed,
			frame: "none",
		});
}

/** Straps of many thin wires side by side, as drives had them. */
function ribbon(into: Heap, places: readonly V[], wide: number, up: V) {
	swept(into.of("grey-body"), line(places, 8), [wide, 0.0016], {
		up,
		rows: 9,
		sides: 4,
		even: 0.6,
	});
}

function before(into: Heap, { low, high }: Room, { card }: Fitted) {
	const [tall, deep] = [high[1] - low[1], high[2] - low[2]];
	const face = high[0] - 0.008;
	const room = face - low[0] - 0.008;
	/** The box for the power is above, behind, and before it are the drives. */
	const box = Math.min(0.092, tall * 0.26);
	const [bh, bd] = [tall - box - 0.016, Math.min(0.3, deep - 0.03)];
	const top = high[1] - box - 0.006;
	const z0 = low[2] + 0.006;
	block(into.of("circuit"), [face, top - bh, z0], [high[0], top, z0 + bd], 0, [
		"+x",
	]);
	const on = (
		stuff: StuffName,
		[a, b]: readonly [number, number],
		[c, d]: readonly [number, number],
		out: number,
		bevel = 0,
	) =>
		block(
			into.of(stuff),
			[face, top - bh * d, z0 + bd * c],
			[face - Math.min(out, room), top - bh * b, z0 + bd * a],
			bevel,
			["+x"],
		);
	// Its chips, large and small, the one that does the work under its fins, and the memory.
	for (const [a, b, c, d] of [
		[0.64, 0.5, 0.76, 0.62],
		[0.64, 0.7, 0.74, 0.78],
		[0.82, 0.52, 0.92, 0.58],
		[0.82, 0.64, 0.92, 0.7],
		[0.8, 0.8, 0.94, 0.88],
	] as const)
		on("graphite", [a, b], [c, d], 0.005);
	const cpu = [0.66, 0.12, 0.86, 0.34] as const;
	on("graphite", [cpu[0], cpu[1]], [cpu[2], cpu[3]], 0.008);
	for (let i = 0; i < 6; i++) {
		const b = cpu[1] + 0.012 + i * 0.035;
		on("alu", [cpu[0] + 0.02, b], [cpu[2] - 0.02, b + 0.014], 0.034);
	}
	for (let i = 0; i < 4; i++) {
		const a = 0.42 + 0.05 * i;
		on("beige-plastic", [a, 0.06], [a + 0.024, 0.4], 0.008);
		if (i < 2) on("circuit", [a + 0.008, 0.08], [a + 0.014, 0.38], 0.03);
	}
	// Slots, and the cards that stand in some of them.
	const slots = clamp(Math.floor((bh * 0.56) / 0.021), 2, 6);
	const first = 0.42;
	for (let i = 0; i < slots; i++) {
		const b = first + ((1 - first - 0.03) * i) / slots;
		on(
			i < slots / 2 ? "white-plastic" : "graphite",
			[0.06, b],
			[0.5, b + 0.026],
			0.011,
		);
		if (card === "none" || i % 2) continue;
		const y = top - bh * (b + 0.013);
		const [out, long] = [Math.min(0.1, room), bd * (i ? 0.46 : 0.62)];
		block(
			into.of("circuit"),
			[face - 0.004, y - 0.001, z0 + 0.004],
			[face - out, y + 0.001, z0 + long],
			0,
		);
		block(
			into.of("steel"),
			[face + 0.004, y - 0.009, z0 - 0.002],
			[face - out - 0.004, y + 0.004, z0 + 0.0015],
			0,
		);
		for (const [s, t, r] of [
			[0.3, 0.3, 0.02],
			[0.62, 0.55, 0.013],
			[0.8, 0.25, 0.01],
		] as const)
			block(
				into.of("graphite"),
				[face - out * t - r, y - 0.001, z0 + long * s - r],
				[face - out * t + r, y + 0.004, z0 + long * s + r],
				0,
				["-y"],
			);
	}
	const inner = low[0] + 0.012;
	const back = Math.min(0.15, deep * 0.4);
	block(
		into.of("steel"),
		[Math.max(inner, high[0] - 0.15), top + 0.006, low[2] + 0.003],
		[high[0], high[1] - 0.003, low[2] + back],
		0.002,
	);
	// The cage of the drives.
	const cage = Math.min(0.2, deep * 0.44);
	const under = high[1] - Math.min(0.18, tall * 0.46);
	block(
		into.of("steel"),
		[Math.max(inner, high[0] - 0.152), under, high[2] - cage],
		[high[0], high[1] - 0.004, high[2] - 0.002],
		0.002,
	);
	into.moved(
		() => {
			for (let i = 0; i < 3; i++)
				patch(
					into.of("well"),
					[-cage * 0.86, ((i + 0.35) / 3) * (high[1] - under)],
					[-cage * 0.2, ((i + 0.42) / 3) * (high[1] - under)],
					0,
				);
		},
		toLeft([Math.max(inner, high[0] - 0.152) - 0.0006, under, high[2]]),
	);
	const out = Math.max(inner + 0.004, face - 0.075);
	for (const s of [0, 1])
		ribbon(
			into,
			[
				[face - 0.006, top - bh * (0.5 + 0.16 * s), z0 + bd * 0.97],
				[face - 0.03, top - bh * (0.5 + 0.16 * s), z0 + bd * 0.985],
				[
					out + 0.012 * s,
					top - bh * 0.24,
					Math.min(z0 + bd, high[2] - cage) - 0.016 - 0.02 * s,
				],
				[
					out + 0.02 + 0.012 * s,
					under + 0.03 + 0.05 * s,
					high[2] - cage - 0.026,
				],
				[high[0] - 0.05, under + 0.034 + 0.05 * s, high[2] - cage - 0.002],
			],
			0.044,
			[0, 0, 1],
		);
	cords(
		into,
		["ink-red", "ink-yellow", "graphite", "graphite"],
		[
			[high[0] - 0.05, top + 0.03, low[2] + back - 0.004],
			[high[0] - 0.05, top + 0.024, low[2] + back + 0.03],
			[high[0] - 0.044, under + 0.05, high[2] - cage - 0.03],
			[high[0] - 0.04, under + 0.06, high[2] - cage],
		],
		[0.006, 0, 0],
		0.0045,
		4,
	);
}
