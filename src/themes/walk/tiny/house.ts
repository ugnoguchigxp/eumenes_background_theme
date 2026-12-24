/**
 * The house round its rooms: which room one finds at a stretch of the road and how it is laid out this time, its walls,
 * and the doors from one room into the next.
 */
import type { StuffName } from "../../../parts/household/kinds";
import type { Stretch } from "../../../parts/town/kinds";
import { randomOf } from "../../../parts/random";
import {
	across,
	climbedAt,
	doorwayOf,
	levels,
	MM,
	spans,
	WALL,
	type District,
	type Doorway,
	type HouseRoad,
	type Space,
} from "./kinds";
import {
	GATE,
	put,
	wallsOf,
	type Board,
	type Layers,
	type Layout,
	type Pane,
	type Place,
	type Put,
	type Season,
} from "./layout";

/** A flat piece of a wall: from the corner `at` along `u` and `v`; it is seen from where they turn to the left. */
export type Flat = { stuff: StuffName; at: Place; u: Place; v: Place };
/** One of the two walls that one goes through, as the room sees it: where its face stands along the way, and the hole in it. */
export type Door = Doorway & {
	at: number;
	/** 1: one goes out of the room there. */
	on: 1 | -1;
	/** The hole's middle for who goes through, and how high the floor lies there. */
	middle: number;
	low: number;
	/** What lies beyond it. */
	beyond: Space;
	/** The other side sees it as this one does, and not as in a mirror. */
	alike: boolean;
};
export type RoomPlan = {
	room: Space;
	/** Where it begins and ends along the road, and where the place that it is written down from lies in the world. */
	from: number;
	to: number;
	place: { x: number; y: number; z: number; heading: number };
	/** The walls that one comes in and leaves by, in millimetres from there. */
	start: number;
	end: number;
	layout: Layout;
	/** Left is right in it. */
	mirrored: boolean;
	into: Door;
	out: Door;
};

/** Half of a wall, in millimetres: so much of a door belongs to the room on either side. */
export const HALF = WALL / 2 / MM;

const isSpace = (stretch: Stretch<District>) => stretch.district !== "wall";
/** The rooms, and the hall, that one comes through between two places of the road: each once, by where it begins. */
export function roomsOf(road: HouseRoad, from: number, to: number) {
	const found: { room: Space; set: number; from: number; to: number }[] = [];
	for (const { district, set = 0, ...at } of road
		.stretches(Math.max(0, from), to)
		.filter(isSpace)) {
		const room = district as Space;
		// (The way over the hall is of two bends.)
		const first =
			at.bend && !at.begins ? at.from - spans[room].long / 2 : at.from;
		if (found.at(-1)?.from === first) continue;
		found.push({ room, set, from: first, to: first + spans[room].long });
	}
	return found;
}
export type Found = ReturnType<typeof roomsOf>[number];
/** Which way round a room is found. (The hall lies as the way over it goes.) */
function isMirrored(road: HouseRoad, { room, from, to }: Found) {
	if (room !== "hall") return randomOf(road.seed, from, 523)() < 0.5;
	const [a, b] = [road.at(from), road.at(to)];
	const [c, s] = [Math.cos(a.heading), Math.sin(a.heading)];
	return c * (b.z - a.z) - s * (b.x - a.x) < 0;
}
/** How a room of the road is found: where it begins alone decides, and the season for the garden. */
export function planRoom(
	road: HouseRoad,
	found: Found,
	layers: Layers,
	season: Season,
): RoomPlan {
	const { room, set, from, to } = found;
	const random = randomOf(road.seed, from, 523);
	random();
	const mirrored = isMirrored(road, found);
	// (Where the road begins, one comes from such a room as if it went on.)
	const before = roomsOf(road, from - WALL - 2, from - WALL - 1)[0];
	const after = roomsOf(road, to + WALL + 1, to + WALL + 2)[0]!;
	const [start, end] = wallsOf(room);
	const last = room === "hall" ? across.aside : 0;
	const beyond = before?.room ?? (room === "garden" ? "garden" : "hall");
	const doorAt = (on: 1 | -1): Door => {
		const there = on > 0 ? after : before;
		const alike = !there || isMirrored(road, there) === mirrored;
		const doorway =
			on > 0 ? doorwayOf(room, after.room) : doorwayOf(beyond, room);
		const middle = on > 0 ? last : 0;
		const at = on > 0 ? end : start;
		// (A door is as the room that one comes out of sees it.)
		const [a, b] =
			on > 0 || alike
				? [doorway.from, doorway.to]
				: [-doorway.to, -doorway.from];
		return {
			...doorway,
			from: middle + a,
			to: middle + b,
			at,
			on,
			middle,
			low: climbedAt(room, at) - levels[room],
			beyond: on > 0 ? after.room : beyond,
			alike,
		};
	};
	const out = doorAt(1);
	const into = doorAt(-1);
	const layout = layers[room]({
		random,
		set,
		into,
		out,
		season,
	});
	const point = road.at(from + spans[room].before);
	return {
		room,
		from,
		to,
		place: { ...point, y: road.at(from).y + levels[room] * MM },
		start,
		end,
		layout,
		mirrored,
		into,
		out,
	};
}

type Rect = { from: number; to: number; low: number; high: number };
/** What is left of a wall round the holes in it: strips from left to right. */
export function round(wall: Rect, holes: readonly Rect[]): Rect[] {
	const cuts = [
		...new Set(
			[
				wall.from,
				wall.to,
				...holes.flatMap(({ from, to }) => [from, to]),
			].filter((at) => at >= wall.from && at <= wall.to),
		),
	].toSorted((a, b) => a - b);
	return cuts.slice(1).flatMap((to, i) => {
		const from = cuts[i]!;
		const middle = (from + to) / 2;
		const here = holes
			.filter((hole) => hole.from < middle && hole.to > middle)
			.toSorted((a, b) => a.low - b.low);
		const left: Rect[] = [];
		let low = wall.low;
		for (const hole of here) {
			if (hole.low > low) left.push({ from, to, low, high: hole.low });
			low = Math.max(low, hole.high);
		}
		if (low < wall.high) left.push({ from, to, low, high: wall.high });
		return left;
	});
}
const holeOf = ({ from, to, low, high }: Door): Rect => ({
	from,
	to,
	low,
	high: low + high,
});
/** The walls between two gardens end so high over the ground, and all others at the ceiling or the eaves. */
const topOf = ({ drop, high }: Layout, { kind, low }: Door) =>
	kind === "gate" ? low + GATE : high - drop;

/** Boards that lie on a floor of their own: that one is seen between them no more. */
const UNDER = 8;
/** The walls, the floor and the ceiling of a room: `ends` are the walls that one comes through, as deep as they are the room's. */
export function shellOf({ layout, into, out, start, end }: RoomPlan) {
	const { left, right, drop, wall, floor, open } = layout;
	const [low, high] = [-drop, layout.high - drop];
	const panesIn = (which: Pane["wall"]) =>
		layout.panes.filter((pane) => pane.wall === which && !pane.door);
	const through = (door: Door): Flat[] => {
		const { at, on } = door;
		const hole = holeOf(door);
		const holes = [hole, ...panesIn(on > 0 ? "end" : "start")];
		const face = round(
			{ from: -left, to: right, low, high: topOf(layout, door) },
			holes,
		).map((r): Flat => ({
			stuff: wall,
			at: [on < 0 ? r.to : r.from, at, r.low],
			u: [on < 0 ? r.from - r.to : r.to - r.from, 0, 0],
			v: [0, 0, r.high - r.low],
		}));
		// (The half that goes on reaches a little into the other one: no light comes through between the two.)
		const [near, far] = [at, at + on * (HALF + (on > 0 ? 3 : 0))].toSorted(
			(a, b) => a - b,
		) as [number, number];
		const [wide, tall, deep] = [
			hole.to - hole.from,
			hole.high - hole.low,
			far - near,
		];
		// (Between two gardens, and before the front door, it is of stone.)
		const paved = door.kind === "gate" || door.kind === "front";
		const tread: StuffName = paved ? "granite" : "oak";
		return [
			...face,
			{
				stuff: tread,
				at: [hole.from, near, hole.low],
				u: [wide, 0, 0],
				v: [0, deep, 0],
			},
			{
				stuff: wall,
				at: [hole.from, far, hole.high],
				u: [wide, 0, 0],
				v: [0, -deep, 0],
			},
			{
				stuff: wall,
				at: [hole.from, near, hole.low],
				u: [0, deep, 0],
				v: [0, 0, tall],
			},
			{
				stuff: wall,
				at: [hole.to, far, hole.low],
				u: [0, -deep, 0],
				v: [0, 0, tall],
			},
		];
	};
	const ends = [...through(into), ...through(out)];
	const long = end - start;
	const boarded = layout.puts.some(({ cut }) => cut);
	const ground: Flat = {
		stuff: floor,
		at: [-left, start, low - (boarded ? UNDER : 0)],
		u: [left + right, 0, 0],
		v: [0, long, 0],
	};
	if (open) return { ends, shell: [ground] };
	const shell: Flat[] = [
		ground,
		{
			stuff: "plaster",
			at: [-left, end, high],
			u: [left + right, 0, 0],
			v: [0, -long, 0],
		},
		{
			stuff: wall,
			at: [-left, start, low],
			u: [0, long, 0],
			v: [0, 0, high - low],
		},
		...round({ from: start, to: end, low, high }, panesIn("right")).map(
			(r): Flat => ({
				stuff: wall,
				at: [right, r.to, r.low],
				u: [0, r.from - r.to, 0],
				v: [0, 0, r.high - r.low],
			}),
		),
	];
	return { ends, shell };
}
/** The holes in the two walls that one comes through, in metres, as the shaders know them: from the left, to the right, up from there to there; and where each wall ends and stands. */
export const waysOf = ({ layout, into, out, mirrored }: RoomPlan) =>
	[into, out].map((door) => {
		const { from, to, low, high } = holeOf(door);
		const [a, b] = mirrored ? [-to, -from] : [from, to];
		return {
			hole: [a * MM, b * MM, low * MM, high * MM] as const,
			wall: [topOf(layout, door) * MM, -door.at * MM] as const,
		};
	});

/** What is over the walls of a garden: the eaves of the house, or the tiles that keep the rain off a wall. */
const copingOf = ({ layout, into, out }: RoomPlan) =>
	[into, out].map((door): Board => {
		const { kind, at, on } = door;
		const wall = kind === "gate";
		const top = topOf(layout, door);
		const [deep, thick] = wall ? [170, 34] : [330, 60];
		const [a, b] = [at - on * deep, at + on * HALF].toSorted((p, q) => p - q);
		return {
			stuff: wall ? "concrete" : "oak",
			low: [-layout.left, a!, top],
			high: [layout.right, b!, top + thick],
			edge: 4,
			along: "x",
		};
	});
const SKIRTING = { high: 60, thick: 9 };
/** So wide is the frame round the panes of a window. */
const FRAME = 50;
/** What goes round a door on the wall, and how far it stands out of it. */
const CASING = { wide: 52, thick: 14 };
/** So much of a sill is over the floor; and how thick the frame is to either side of it. */
const SILL = 3;
const JAMB = { door: 34, opening: 19 } as const;
/** What is nailed to the walls: their foot, or in a garden what they end in, and what goes round the doors. */
export function trimOf(plan: RoomPlan): Board[] {
	const { layout, into, out, start, end } = plan;
	const { left, right, drop, open } = layout;
	if (open) return copingOf(plan);
	const { high, thick } = SKIRTING;
	const foot = -drop;
	const skirting = (low: Place, to: Place): Board => ({
		stuff: "white-paint",
		low,
		high: to,
		edge: 2,
	});
	return [
		skirting([-left, start, foot], [thick - left, end, foot + high]),
		// (It ends at a window that goes down to the floor.)
		...round(
			{ from: start, to: end, low: foot, high: foot + high },
			layout.panes
				.filter((pane) => pane.wall === "right" && pane.low < foot + high)
				.map(({ from, to }) => ({
					from: from - FRAME,
					to: to + FRAME,
					low: foot,
					high: foot + high,
				})),
		).map(({ from, to }) =>
			skirting([right - thick, from, foot], [right, to, foot + high]),
		),
		...[into, out].flatMap((door): Board[] => {
			const { at, on, kind, low } = door;
			const hole = holeOf(door);
			const cased = kind !== "front";
			const wide = cased ? CASING.wide : 0;
			/** From the wall's face out into the room. */
			const off = (by: number) =>
				[at, at - on * by].toSorted((a, b) => a - b) as [number, number];
			const [a, b] = off(thick);
			const [c, d] = off(CASING.thick);
			const stuff: StuffName = kind === "opening" ? "oak" : "white-paint";
			const piece = (
				from: number,
				to: number,
				bottom: number,
				top: number,
			): Board => ({
				stuff,
				low: [from, c, bottom],
				high: [to, d, top],
				edge: 2.5,
			});
			// (It covers the edge of the hole.)
			const over = 6;
			const [near, far] = [at, at + on * HALF];
			const half = [near, far].toSorted((p, q) => p - q) as [number, number];
			// (Its edge is in front of the wall under it.)
			const sill = [near - on * 1.5, far].toSorted((p, q) => p - q) as [
				number,
				number,
			];
			return [
				// (Where the hall's floor comes in at the door, it stands on that.)
				...[
					[thick - left, hole.from - wide] as const,
					[hole.to + wide, right - thick] as const,
				].map(([from, to]) =>
					skirting(
						[from, a, Math.max(foot, low)],
						[to, b, Math.max(foot, low) + high],
					),
				),
				...(cased
					? [
							piece(hole.from - wide, hole.from + over, low, hole.high + wide),
							piece(hole.to - over, hole.to + wide, low, hole.high + wide),
							piece(
								hole.from + over,
								hole.to - over,
								hole.high - over,
								hole.high + wide,
							),
						]
					: []),
				// What lies on the floor there, from jamb to jamb: the floors of the two rooms end at it.
				...(kind === "door" || kind === "opening"
					? [
							{
								stuff: "oak",
								low: [hole.from + JAMB[kind], sill[0], low - 10],
								high: [hole.to - JAMB[kind], sill[1], low + SILL],
								along: "x",
							} as const,
						]
					: []),
				...(kind === "opening"
					? [
							[hole.from, hole.from + 20, low, hole.high] as const,
							[hole.to - 20, hole.to, low, hole.high] as const,
							[
								hole.from + 20,
								hole.to - 20,
								hole.high - 20,
								hole.high,
							] as const,
						].map(([from, to, bottom, top]): Board => ({
							stuff: "oak",
							low: [from, half[0], bottom],
							high: [to, half[1], top],
						}))
					: []),
			];
		}),
	];
}
/** The doors that one comes in and leaves by, open as they stand: this room's half of each, and the leaf that opens into it. */
export function doorsOf({ room, into, out }: RoomPlan): Put[] {
	return [into, out].flatMap((door): Put[] => {
		const { at, on, kind, low, middle, beyond, alike } = door;
		const y = at + on * HALF;
		const cut = (on > 0 ? [at - 200, y] : [y, at + 200]) as [number, number];
		/** As who comes out of the other room sees it. */
		const seen = on > 0 || alike ? 1 : -1;
		const other = seen < 0 && { mirrored: true as const };
		if (kind === "door") {
			// (It opens into the room that lies on the hall: to the right of who goes through.)
			const opens = room !== "hall" && (on > 0 || beyond === "hall");
			const turn =
				room === "hall" ? (on > 0 ? 180 : 0) : opens && on < 0 ? 180 : 0;
			const hung = !turn && { mirrored: true as const };
			return [
				put("H04_room_door", middle, y, low - 2, turn, {
					without: ["leaf", "hinge"],
					cut,
				}),
				...(opens
					? [
							put("H04_room_door", middle, y, low - 2, turn, {
								...hung,
								only: ["leaf", "hinge"],
								swing: { leaf: [-394, -22, -94] },
							}),
						]
					: []),
			];
		}
		// (Its sill is let into the floor, all but what one steps over.)
		if (kind === "front")
			return [
				put("E04_front_door", middle + seen * 135, y, low + 4 - 18, 0, {
					...other,
					without: ["leaf", "hinge"],
					cut,
				}),
				...(on < 0
					? [
							put("E04_front_door", middle + seen * 135, y, low + 4 - 18, 0, {
								...other,
								only: ["leaf", "hinge"],
								swing: { leaf: [-560, 26, 100] },
							}),
						]
					: []),
			];
		if (kind === "window")
			return [
				// (Its rails are as high as a wall to feet so small.)
				put("H06_french_window", middle + seen * 420, y, low - 42, 0, {
					...other,
					drawn: { "pane-left": [792, 0, 0] },
					cut,
				}),
				...(on < 0
					? [
							put(
								"P04_sheer_curtain",
								middle + seen * 830,
								at + 66,
								low + 1985,
								0,
								{ sways: "hung" },
							),
						]
					: []),
			];
		return [];
	});
}
