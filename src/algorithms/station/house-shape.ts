/** A station's house itself: walls that one goes through, seen from both sides, its roof, and in it the gates, the window where tickets are sold, and where one waits. */
import {
	board,
	type Built,
	type Frame,
	frame,
	type Of,
	type P,
	quad,
	within,
} from "../house/pieces";
import { sloped } from "../house/roof";
import type { Style } from "../house/styles";
import { rounded, swept } from "../house/swept";
import { randomOf } from "../random";
import type { V } from "../vector";
import { GROUND, laid } from "./deck";
import { bench } from "./furniture";
import { APRON, type Floor, GATES, type Hall, type House } from "./house";
import { gates, tickets } from "./house-gates";
import {
	concrete,
	type Look,
	lookOf,
	type Opening,
	wall,
	windows,
} from "./house-walls";
import { hung, type LampKind } from "./lamps";
import { type Made, PANE } from "./roofs";
import { dial } from "./clocks";
import { signsOf, titled } from "./signs";
import type { StationAsked } from "./styles";
import type { Land } from "./values";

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
/** Where people wait in a house: on benches along the wall to the platform, and along the one at its end. In its own frame. */
export function benchesIn({ wide, deep, wait, thick }: House) {
	const room = wide / 2 - thick - wait;
	const all: { at: V; turn: number }[] = [];
	for (let k = 0; k < Math.floor((room - 0.2) / 2.5); k++)
		all.push({
			at: [wait + 1.35 + k * 2.5, 0.004, -thick - 0.4],
			turn: Math.PI,
		});
	if (deep > 5.5 && room > 1.6)
		all.push({
			at: [wide / 2 - thick - 0.42, 0.004, -deep / 2 - 0.5],
			turn: -Math.PI / 2,
		});
	return all;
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
	asked: StationAsked,
	lamp: LampKind | undefined,
	hour: number,
	seed: number,
) {
	const { land, built, seen } = asked;
	const { shape } = made;
	const { style, at, turn, wide, deep, high, gate, door, office } = house;
	const look = lookOf(style, land, built);
	const f = frame(at, turn);
	const [half, t] = [wide / 2, house.thick];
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
	// What it stands on, down to the ground.
	const foot = GROUND - 0.02 - at[1];
	if (foot < -0.06)
		board(
			shape,
			f,
			[-half - 0.05, foot, -deep - 0.05],
			[half + 0.05, -0.004, 0.05],
			look.round ?? concrete,
			{ but: "td", laid: true },
		);
	const side = (gap: P): Opening[] => [
		...windows([-half + t, gap[0] - 0.15], look),
		through(gap),
		...windows([gap[1] + 0.15, half - t], look),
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
			windows([t + 0.1, deep - t - 0.1], look),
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
	tickets(made, own, long, look, seen, seed);
	gates(
		shape,
		within(f, [(gate[0] + gate[1]) / 2, 0, -t - GATES]),
		gate[1] - gate[0] + 0.5,
		land,
		seen,
		seed,
	);
	for (const [k, { at, turn }] of benchesIn(house).entries())
		bench(shape, within(f, at, turn), land, seen, seed + k);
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

	porch(made, street, look, door, style);
	titled(
		shape,
		within(street, [
			0,
			style === "glass" ? high - 0.45 : 3.02,
			style === "glass" ? 0.1 : 1.36,
		]),
		[Math.min(3.4, door[1] - door[0]), 0.5],
		land,
		signsOf(asked),
		seed,
		made.said,
	);
	if (style === "concrete" && built === "1950")
		tower(made, street, look, half, high, hour, land);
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

/** What parts those who have a ticket from the others in a hall over the rails: gates across it, with glass on both sides of them; and at its end what one buys one from. */
export function halled(
	made: Made,
	{ x, y, half, z, turn, end }: Hall,
	{ land, built, seen }: StationAsked,
	seed: number,
) {
	const { shape, panes } = made;
	const f = frame([x, y, z], turn);
	const room = Math.min(2 * half - 0.4, 4.6);
	gates(shape, f, room, land, seen, seed);
	const steel: Of = { stuff: "iron", tint: [0.55, 0.56, 0.56], seed: 184 };
	for (const s of [-1, 1]) {
		const [a, b] = [s * (room / 2 + 0.06), s * (half + 0.02)];
		if (Math.abs(b - a) < 0.3) continue;
		const [low, up] = [Math.min(a, b), Math.max(a, b)];
		for (const at of [low + 0.03, up - 0.03])
			board(shape, f, [at - 0.03, 0, -0.03], [at + 0.03, 1.3, 0.03], steel, {
				but: "d",
			});
		board(shape, f, [low + 0.06, 1.24, -0.02], [up - 0.06, 1.28, 0.02], steel);
		quad(
			panes,
			f,
			[
				[low + 0.06, 0.08, 0],
				[up - 0.06, 0.08, 0],
				[up - 0.06, 1.24, 0],
				[low + 0.06, 1.24, 0],
			],
			PANE,
		);
	}
	if (end === undefined) return;
	// (It looks along the hall from the end that is nearer to the street.)
	const own = frame([x - half, y, end], 0);
	const look = lookOf("panel", land, built);
	quad(
		shape,
		own,
		[
			[0.12, 0, 0],
			[2 * half - 0.12, 0, 0],
			[2 * half - 0.12, 2.9, 0],
			[0.12, 2.9, 0],
		],
		look.inner,
		{ open: [0.8, 0.8, 0.8, 0.8] },
	);
	const at = 2 * half * 0.27;
	quad(
		shape,
		own,
		[
			[at - 0.55, 1, 0.006],
			[at + 0.55, 1, 0.006],
			[at + 0.55, 1.8, 0.006],
			[at - 0.55, 1.8, 0.006],
		],
		{ stuff: "lettered", tint: [0.5, 0.52, 0.5], seed: 224 },
		{ from: [0, 60] },
	);
	tickets(made, own, 2 * half, look, seen, seed);
}
