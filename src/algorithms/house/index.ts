/** One house from outside: `house(asked, seed)`. It stands with the foot of its front on x = 0, z = 0 and looks along +z; metres, +y up. */
import { counted, positive, seeded } from "../limits";
import { randomOf } from "../random";
import {
	doorIn,
	edgeOf,
	lampOn,
	shopIn,
	windowIn,
	type Hole,
	type Trim,
} from "./openings";
import {
	bar,
	board,
	built,
	frame,
	quad,
	sheet,
	toned,
	within,
	type Built,
	type Frame,
	type Of,
	type Rgb,
} from "./pieces";
import { flat, lean, sloped } from "./roof";
import { styles, type RoofKind, type Style, type StyleName } from "./styles";

export { styles };

export type HouseAsked = {
	style: StyleName;
	/** Metres along its front and back from it. */
	wide: number;
	deep: number;
	floors: number;
	/** If its walls on the left and on the right are not hidden by a house next to it. */
	left?: boolean;
	right?: boolean;
	/** Its roof, if not as chance has it; and whether there is a shop in it. */
	roof?: RoofKind;
	shop?: boolean;
};
export type House = {
	shape: Built;
	/** How high its front wall is, and all of it. */
	eaves: number;
	high: number;
};
type Chance = () => number;
const pick = <T>(list: readonly T[], chance: Chance): T =>
	list[Math.floor(chance() * list.length)]!;
const byte = (chance: Chance) => Math.floor(chance() * 256);

export function house(
	{
		style: name,
		wide,
		deep,
		floors,
		left = true,
		right = true,
		roof,
		shop,
	}: HouseAsked,
	seed: number,
): House {
	positive("how wide a house is", wide);
	positive("how deep a house is", deep);
	counted("floors", floors, 1, 40);
	seeded(seed);
	const style: Style = styles[name];
	const chance = randomOf(seed);
	const out = built();
	const front = frame([0, 0, 0]);
	const half = wide / 2;
	const shade = 0.96 + 0.08 * chance();
	const wall: Of = {
		stuff: style.wall.stuff,
		tint: toned(pick(style.wall.tints, chance), shade),
		seed: byte(chance),
	};
	const ground: Of = style.ground
		? {
				stuff: style.ground.stuff,
				tint: toned(pick(style.ground.tints, chance), shade),
				seed: byte(chance),
			}
		: wall;
	const { has = {}, window: win } = style;
	const kind = roof ?? pick(style.roof.kinds, chance);
	const tint = pick(style.roof.tints, chance);
	const trade = shop ?? chance() < (style.shop?.often ?? 0);
	const storeys = Array.from(
		{ length: floors },
		(_, k) => style.storeys[k ? 1 : 0] * (k || !trade ? 1 : 1.06),
	);
	const tops = storeys.map((_, k) =>
		storeys.slice(0, k + 1).reduce((a, b) => a + b, 0),
	);
	const eaves = tops.at(-1)! + (kind === "flat" ? 0 : 0.12);
	const jut = (k: number) => (has.juts ?? 0) * k;
	const trim: Trim = {
		deep: win.deep,
		wall,
		frame: pick(win.frames, chance),
		panes: win.panes,
		round: win.round && { ...win.round },
		sill: win.ledge && { ...win.ledge },
		lintel: win.lintel && { ...win.lintel },
		shutters:
			win.shutters && chance() < win.shutters.often
				? pick(win.shutters.tints, chance)
				: undefined,
		bars: win.bars && { ...win.bars },
	};
	const boxes =
		chance() < (win.boxes ?? 0) ? ([0.45, 0.36, 0.29] as Rgb) : undefined;
	const leaf = pick(style.door.tints, chance);
	const bays = Math.max(1, Math.floor((wide - 0.5) / style.bay));
	const apart = wide / bays;
	const at = (k: number) => -half + apart * (k + 0.5);
	const entry =
		bays < 3
			? Math.floor(chance() * bays)
			: 1 + Math.floor(chance() * (bays - 2));
	const slim = Math.min(1, (apart - 0.4) / win.wide);

	/** The front, floor by floor: its holes first, then the wall round them. */
	storeys.forEach((_, k) => {
		const low = k ? tops[k - 1]! : 0;
		const high = tops[k]!;
		const own = within(front, [0, 0, jut(k)]);
		const stuff = k ? wall : ground;
		const mine: Trim = { ...trim, wall: stuff };
		const holes: Hole[] = [];
		if (!k && trade) {
			const hole: Hole = {
				x: 0,
				y: style.door.step ? 0.12 : 0,
				wide: wide - 0.7,
				high: high - 0.32,
				head: "flat",
			};
			holes.push(hole);
			const { tints, awnings } = style.shop!;
			const sign = pick(tints, chance);
			shopIn(
				out,
				own,
				hole,
				{
					frame: toned(sign, 0.82),
					sign,
					marks: [0.76, 0.72, 0.62],
					awning: chance() < 0.65 ? pick(awnings, chance) : undefined,
					deep: 0.16,
				},
				chance,
			);
		} else
			for (let i = 0; i < bays; i++) {
				if (!k && i === entry) {
					const { door } = style;
					const hole: Hole = {
						x: at(i),
						y: door.step,
						wide: Math.min(door.wide, apart - 0.4),
						high: Math.min(door.high, high - door.step - 0.25),
						head: door.head,
					};
					holes.push(hole);
					doorIn(
						out,
						own,
						hole,
						{
							...mine,
							kind: door.kind,
							leaf,
							shutters: undefined,
							bars: undefined,
						},
						chance,
					);
					if (has.lamp && apart > 1.7)
						lampOn(out, own, [
							hole.x + (i ? -1 : 1) * (hole.wide / 2 + 0.32),
							2.15,
						]);
					continue;
				}
				// (A house of earth has here and there no window.)
				if (name === "adobe" && chance() < 0.3) continue;
				const hole: Hole = {
					x: at(i),
					y: low + win.sill,
					wide: win.wide * slim,
					high: Math.min(
						win.high * (k || !trade ? 1 : 1.05),
						high - low - win.sill - 0.3,
					),
					head: win.head,
				};
				holes.push(hole);
				const balcony = !!has.balconies && k === 1 && chance() < 0.35;
				windowIn(
					out,
					own,
					hole,
					{ ...mine, box: !balcony && k ? boxes : undefined },
					chance,
					win.paper ? "paper" : "glass",
				);
				if (balcony) railing(out, own, hole);
			}
		const top = k === floors - 1 && kind !== "gable" ? eaves : high;
		walled(out, own, [-half, half], [low, top], holes, stuff);
		if (style.foot && !k) footOf(out, own, half, holes, style.foot);
		if (jut(1) && k) {
			// What stands out is carried by a beam, and is dark underneath.
			quad(
				out,
				own,
				[
					[-half, low, -jut(1)],
					[half, low, -jut(1)],
					[half, low, 0],
					[-half, low, 0],
				],
				stuff,
				{ open: [0.3, 0.3, 0.5, 0.5] },
			);
			for (let x = -half + 0.2; x < half; x += 0.62)
				board(
					out,
					own,
					[x, low - 0.16, -jut(1)],
					[x + 0.15, low, 0.03],
					{ stuff: "timber", tint: has.beams!, seed: byte(chance) },
					{ but: "bt" },
				);
		}
		if (has.beams && (k || !style.ground))
			beams(
				out,
				own,
				{
					half,
					low,
					high: top,
					holes,
					tint: has.beams,
					plain: name === "machiya",
				},
				chance,
			);
		if (has.bands && k)
			board(
				out,
				own,
				[-half, low - 0.09, 0],
				[half, low + 0.09, 0.07],
				{ stuff: "plaster", tint: has.bands, seed: 3 },
				{ but: "b" },
			);
		sideWalls(
			out,
			own,
			{
				half,
				long: deep + jut(k),
				left,
				right,
				low,
				high,
				top,
				name,
				style,
				floor: k,
				trim: mine,
			},
			chance,
		);
	});
	const last = jut(floors - 1);
	quad(
		out,
		front,
		[
			[half, 0, -deep],
			[-half, 0, -deep],
			[-half, eaves, -deep],
			[half, eaves, -deep],
		],
		wall,
	);
	const covers: Of = { stuff: style.roof.stuff, tint, seed: byte(chance) };
	const attic: Trim = { ...trim, panes: [2, 2], box: undefined };
	const high =
		kind === "flat"
			? flat(out, front, { half, deep, top: eaves, name, wall, style }, chance)
			: sloped(
					out,
					within(front, [0, 0, last]),
					{
						half,
						deep: deep + last,
						top: kind === "gable" ? tops.at(-1)! : eaves,
						kind,
						covers,
						wall,
						style,
						attic,
						left,
						right,
					},
					chance,
				);
	if (has.lean) lean(out, front, half, tops[0]!, covers, has.beams!);
	if (has.ends && name === "adobe")
		for (let x = -half + 0.45; x < half - 0.2; x += 0.78)
			bar(
				out,
				front,
				[x, eaves - 0.42, -0.1],
				[x, eaves - 0.42, 0.42 + 0.12 * chance()],
				0.13,
				0.13,
				{ stuff: "timber", tint: has.ends, seed: byte(chance) },
			);
	return { shape: out, eaves, high };
}

/** A storey's two sides, as far back as the house goes. */
function sideWalls(
	out: Built,
	own: Frame,
	{
		half,
		long,
		left,
		right,
		low,
		high,
		top,
		name,
		style,
		floor,
		trim,
	}: {
		half: number;
		long: number;
		left: boolean;
		right: boolean;
		low: number;
		high: number;
		top: number;
		name: StyleName;
		style: Style;
		floor: number;
		trim: Trim;
	},
	chance: Chance,
) {
	const { has = {}, window: win } = style;
	const stuff = trim.wall;
	for (const [shown, side] of [
		[left, -1],
		[right, 1],
	] as const) {
		if (!shown) continue;
		const f = within(
			own,
			[side * half, 0, side > 0 ? 0 : -long],
			(side * Math.PI) / 2,
		);
		const some: Hole[] = [];
		if (long > 3.2 && name !== "offices")
			for (let s = 0; s < Math.floor(long / 3.4); s++)
				if (chance() < 0.6)
					some.push({
						x: (long * (s + 0.5)) / Math.floor(long / 3.4),
						y: low + win.sill,
						wide: win.wide,
						high: Math.min(win.high, high - low - win.sill - 0.3),
						head: win.head,
					});
		for (const hole of some)
			windowIn(out, f, hole, trim, chance, win.paper ? "paper" : "glass");
		walled(out, f, [0, long], [low, top], some, stuff);
		if (has.beams && (floor || !style.ground))
			beams(
				out,
				f,
				{
					half: long / 2,
					middle: long / 2,
					low,
					high: top,
					holes: some,
					tint: has.beams,
					plain: name === "machiya",
				},
				chance,
			);
		if (style.foot && !floor)
			board(
				out,
				f,
				[0, 0, 0],
				[long, style.foot.high, 0.05],
				{ ...style.foot, seed: 5 },
				{ but: "bd", laid: true },
			);
		if (has.bands && floor)
			board(
				out,
				f,
				[0, low - 0.09, 0],
				[long, low + 0.09, 0.07],
				{ stuff: "plaster", tint: has.bands, seed: 3 },
				{ but: "b" },
			);
	}
}

/** A storey's wall round its holes, cut upright between each of them and the next. */
function walled(
	out: Built,
	f: Frame,
	[left, right]: readonly [number, number],
	[low, high]: readonly [number, number],
	holes: readonly Hole[],
	of: Of,
) {
	const all = holes.toSorted((a, b) => a.x - b.x);
	let from = left;
	for (let i = 0; i < Math.max(1, all.length); i++) {
		const [own, next] = [all[i], all[i + 1]];
		const to =
			own && next ? (own.x + own.wide / 2 + next.x - next.wide / 2) / 2 : right;
		sheet(
			out,
			f,
			[
				[from, low],
				[to, low],
				[to, high],
				[from, high],
			],
			own ? [edgeOf(own)] : [],
			0,
			of,
		);
		from = to;
	}
}
/** A course of stone along the foot of a wall, but for its doors. */
function footOf(
	out: Built,
	f: Frame,
	half: number,
	holes: readonly Hole[],
	{ stuff, tint, high }: NonNullable<Style["foot"]>,
) {
	const doors = holes
		.filter(({ y }) => y < high)
		.map(({ x, wide }) => [x - wide / 2 - 0.17, x + wide / 2 + 0.17] as const)
		.toSorted((a, b) => a[0] - b[0]);
	let from = -half;
	for (const [a, b] of [...doors, [half, half] as const]) {
		if (a - from > 0.05)
			board(
				out,
				f,
				[from, 0, 0],
				[Math.min(a, half), high, 0.06],
				{ stuff, tint, seed: 5 },
				{ but: "bd", laid: true },
			);
		from = Math.max(from, b);
	}
}
/** The beams that such a wall is held by: upright beside each hole, level over and under it, and aslant at the ends. */
function beams(
	out: Built,
	f: Frame,
	{
		half,
		middle = 0,
		low,
		high,
		holes,
		tint,
		plain,
	}: {
		half: number;
		middle?: number;
		low: number;
		high: number;
		holes: readonly Hole[];
		tint: Rgb;
		plain: boolean;
	},
	chance: Chance,
) {
	const of = (): Of => ({ stuff: "timber", tint, seed: byte(chance) });
	const [left, right] = [middle - half, middle + half];
	const w = plain ? 0.11 : 0.15;
	const level = (y: number) =>
		board(out, f, [left, y - w / 2, 0], [right, y + w / 2, 0.028], of(), {
			but: "b",
		});
	const upright = (x: number, a = low, b = high) =>
		board(out, f, [x - w / 2, a, 0], [x + w / 2, b, 0.024], of(), {
			but: "bd",
		});
	level(low + w / 2);
	level(high - w / 2);
	upright(left + w / 2);
	upright(right - w / 2);
	const sides = holes.flatMap(({ x, wide }) => [
		x - wide / 2 - 0.09 - w / 2,
		x + wide / 2 + 0.09 + w / 2,
	]);
	for (const x of sides) if (x > left + w && x < right - w) upright(x);
	if (plain) return;
	for (const y of new Set(holes.map(({ y }) => y - 0.09 - w / 2))) level(y);
	const at = [left + w, ...sides, right - w].toSorted((a, b) => a - b);
	for (let i = 0; i < at.length; i += 2) {
		const [a, b] = [at[i]!, at[i + 1]!];
		if (!(b - a > 0.35)) continue;
		const [up, down] =
			i === 0 || (i < at.length - 2 && chance() < 0.5) ? [b, a] : [a, b];
		bar(
			out,
			f,
			[down, low + w, 0.008],
			[up, high - w, 0.008],
			w * 0.9,
			0.028,
			of(),
			[0, 0, 1],
		);
	}
}
/** A balcony of iron before a window. */
function railing(out: Built, f: Frame, { x, y, wide }: Hole) {
	const iron: Of = { stuff: "iron", tint: [0.2, 0.21, 0.21], seed: 1 };
	const [a, b, z, foot] = [
		x - wide / 2 - 0.3,
		x + wide / 2 + 0.3,
		0.62,
		y - 0.12,
	];
	board(
		out,
		f,
		[a, foot - 0.1, 0],
		[b, foot, z],
		{ stuff: "plaster", tint: [0.62, 0.59, 0.53], seed: 4 },
		{ but: "b" },
	);
	board(out, f, [a, foot + 0.92, z - 0.04], [b, foot + 0.96, z], iron, {
		but: "",
	});
	for (const s of [a, b - 0.04])
		board(out, f, [s, foot + 0.92, 0], [s + 0.04, foot + 0.96, z], iron, {
			but: "b",
		});
	for (let s = a + 0.03; s < b; s += 0.115)
		board(
			out,
			f,
			[s - 0.008, foot, z - 0.028],
			[s + 0.008, foot + 0.92, z - 0.012],
			iron,
			{ but: "tdb" },
		);
	for (let s = 0.1; s < z; s += 0.13)
		for (const side of [a + 0.02, b - 0.02])
			board(
				out,
				f,
				[side - 0.008, foot, s - 0.008],
				[side + 0.008, foot + 0.92, s + 0.008],
				iron,
				{ but: "td" },
			);
}
