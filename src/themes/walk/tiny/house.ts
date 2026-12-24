/**
 * The house round its rooms: which room one finds at a stretch of the road and how it is laid out this time, its walls
 * with the holes in them, and the ways from one room into the next.
 */
import type { StuffName } from "../../../parts/household/kinds";
import type { Stretch } from "../../../parts/town/kinds";
import { randomOf } from "../../../parts/random";
import {
	doorwayOf,
	MM,
	type District,
	type Doorway,
	type HouseRoad,
	type Room,
} from "./kinds";
import {
	END,
	GATE,
	HALFWAY,
	START,
	type Layers,
	type Layout,
	put,
	type Board,
	type Pane,
	type Place,
	type Put,
	type Season,
} from "./layout";

/** A flat piece of a wall: from the corner `at` along `u` and `v`; it is seen from where they turn to the left. */
export type Flat = { stuff: StuffName; at: Place; u: Place; v: Place };
/** Half of a way between two rooms, in the millimetres of the one that it belongs to: its middle, and how it is turned. */
export type Half = {
	doorway: Doorway;
	steps: readonly { x: number; y: number; turn: number; along: number }[];
	lined: StuffName;
	floor: StuffName;
};
export type RoomPlan = {
	room: Room;
	/** Where it begins along the road, and there in the world. */
	from: number;
	place: { x: number; y: number; z: number; heading: number };
	layout: Layout;
	/** Left is right in it. */
	mirrored: boolean;
	into: Half;
	out: Half;
};

const isRoom = (stretch: Stretch<District>) => stretch.district !== "gap";
/** The rooms that one comes through between two places of the road. */
export const roomsOf = (road: HouseRoad, from: number, to: number) =>
	road.stretches(Math.max(0, from), to).filter(isRoom);
/** What comes before and after a room; where the road begins, the same as if it went on. */
function neighbours(road: HouseRoad, stretch: Stretch<District>) {
	const find = (from: number, to: number) =>
		roomsOf(road, from, to).find((one) => one.from !== stretch.from)
			?.district as Room | undefined;
	const room = stretch.district as Room;
	return {
		before:
			(stretch.from > 0 && find(stretch.from - 26, stretch.from - 1)) || room,
		after: find(stretch.to + 25, stretch.to + 26) ?? room,
	};
}
/** How a stretch of the road is found: its number alone decides, and the season for the garden. */
export function planRoom(
	road: HouseRoad,
	stretch: Stretch<District>,
	layers: Layers,
	season: Season,
): RoomPlan {
	const { from, set = 0 } = stretch;
	const room = stretch.district as Room;
	const random = randomOf(road.seed, from, 523);
	const mirrored = random() < 0.5;
	const side = mirrored ? -1 : 1;
	const { before, after } = neighbours(road, stretch);
	const out = doorwayOf(room, after);
	const layout = layers[room]({ random, set, out: out.kind, season });
	const place = road.at(from);
	const [c, s] = [Math.cos(place.heading), Math.sin(place.heading)];
	/** The way as this room sees it, in which left may be right, from its wall on to the middle between the two. */
	const steps = (first: number, last: number) =>
		Array.from({ length: 10 }, (_, i) => {
			const at = first + ((last - first) * i) / 9;
			const p =
				at < 0
					? { ...place, x: place.x + c * at, z: place.z + s * at }
					: road.at(at);
			const [dx, dz] = [p.x - place.x, p.z - place.z];
			return {
				x: (side * (-s * dx + c * dz)) / MM,
				y: (c * dx + s * dz) / MM,
				turn: side * (p.heading - place.heading),
				along: Math.abs(at - first) / MM,
			};
		});
	const lined = { lined: layout.way, floor: layout.tread ?? layout.way };
	const half = HALFWAY * MM;
	return {
		room,
		from,
		place,
		layout,
		mirrored,
		into: {
			doorway: doorwayOf(before, room),
			steps: steps(from + START * MM, from + START * MM - half),
			...lined,
		},
		out: {
			doorway: out,
			steps: steps(from + END * MM, from + END * MM + half),
			...lined,
		},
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

const doorOf = ({ wide, high }: Doorway): Rect => ({
	from: -wide / 2,
	to: wide / 2,
	low: 0,
	high,
});
const SKIRTING = { high: 60, thick: 9 };

/** The walls, the floor and the ceiling of a room: `ends` are the walls that one comes through. */
export function shellOf({ layout, into, out }: RoomPlan) {
	const { left, right, drop, wall, floor, open } = layout;
	const [low, high] = [-drop, layout.high - drop];
	const panesIn = (which: Pane["wall"]) =>
		layout.panes.filter((pane) => pane.wall === which);
	/** Across the way, at `y`: `faces` 1 for the one that looks on along it. */
	const across = (
		y: number,
		faces: 1 | -1,
		{ kind }: Doorway,
		holes: readonly Rect[],
	): Flat[] =>
		round(
			// (A gate from one garden into the next stands in a wall that one sees the sky over.)
			{ from: -left, to: right, low, high: kind === "hedge" ? GATE : high },
			holes,
		).map((r) => ({
			stuff: wall,
			at: [faces > 0 ? r.to : r.from, y, r.low],
			u: [faces > 0 ? r.from - r.to : r.to - r.from, 0, 0],
			v: [0, 0, r.high - r.low],
		}));
	const ends = [
		...across(START, 1, into.doorway, [
			doorOf(into.doorway),
			...panesIn("start"),
		]),
		...across(END, -1, out.doorway, [doorOf(out.doorway), ...panesIn("end")]),
	];
	const long = END - START;
	const ground: Flat = {
		stuff: floor,
		at: [-left, START, low],
		u: [left + right, 0, 0],
		v: [0, long, 0],
	};
	if (open) return { ends, shell: [ground] };
	const shell: Flat[] = [
		ground,
		{
			stuff: "plaster",
			at: [-left, END, high],
			u: [left + right, 0, 0],
			v: [0, -long, 0],
		},
		{
			stuff: wall,
			at: [-left, START, low],
			u: [0, long, 0],
			v: [0, 0, high - low],
		},
		...round({ from: START, to: END, low, high }, panesIn("right")).map(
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
/** The two walls that one comes through, in metres: half as wide as the way and as high, how high the wall is, and where. */
export const waysOf = ({ layout: { high, drop }, into, out }: RoomPlan) =>
	[[into.doorway, START] as const, [out.doorway, END] as const].map(
		([way, y]): readonly [number, number, number, number] => [
			(way.wide / 2) * MM,
			way.high * MM,
			(way.kind === "hedge" ? GATE : high - drop) * MM,
			-y * MM,
		],
	);
/** What is over the walls of a garden: the eaves of the house, or the tiles that keep the rain off a wall. */
function copingOf({
	layout: { left, right, drop, high },
	into,
	out,
}: RoomPlan) {
	return [
		[START, 1, into.doorway] as const,
		[END, -1, out.doorway] as const,
	].flatMap(([y, on, { kind }]): Board[] => {
		const wall = kind === "hedge";
		const top = wall ? GATE : high - drop;
		const [deep, thick] = wall ? [170, 34] : [330, 60];
		const [a, b] = [y + on * deep, y - on * 160].toSorted((p, q) => p - q);
		return [
			{
				stuff: wall ? "concrete" : "oak",
				low: [-left, a!, top],
				high: [right, b!, top + thick],
				edge: 4,
				along: "x",
			},
		];
	});
}
/** The foot of the walls, or in a garden what they end in. */
export function skirtingOf(plan: RoomPlan): Board[] {
	const { layout, into, out } = plan;
	const { left, right, drop, open } = layout;
	if (open) return copingOf(plan);
	const { high, thick } = SKIRTING;
	const foot = -drop;
	const pieces: [Place, Place][] = [
		[
			[-left, START, foot],
			[-left + thick, END, foot + high],
		],
		[
			[right - thick, START, foot],
			[right, END, foot + high],
		],
	];
	for (const [y, doorway] of [
		[START, into.doorway],
		[END - thick, out.doorway],
	] as const) {
		// (A way out on the floor goes through it, one higher up over it.)
		const gap =
			drop < high ? doorway.wide / 2 + (doorway.kind === "door" ? 40 : 0) : 0;
		if (!gap)
			pieces.push([
				[-left, y, foot],
				[right, y + thick, foot + high],
			]);
		else
			pieces.push(
				[
					[-left, y, foot],
					[-gap, y + thick, foot + high],
				],
				[
					[gap, y, foot],
					[right, y + thick, foot + high],
				],
			);
	}
	return pieces.map(([low, high]) => ({
		stuff: "white-paint" as const,
		low,
		high,
		edge: 2,
	}));
}
/** So much of a sill is over the floor. */
const SILL = 4;
/** What lies on the floor where two rooms meet, under the door between them: the light changes there. */
export function sillOf({ room, out }: RoomPlan): Board[] {
	if (out.doorway.kind !== "door" || room === "entry") return [];
	const { x, y } = out.steps.at(-1)!;
	const half = out.doorway.wide / 2 + 20;
	return [
		{
			stuff: "oak",
			low: [x - half, y - 45, -10],
			high: [x + half, y + 45, SILL],
			edge: 2,
			along: "x",
		},
	];
}
/** The door that one leaves a room by: it stands open. */
export function doorOut({ room, out }: RoomPlan): Put[] {
	if (out.doorway.kind !== "door") return [];
	// (Out of the garden through a window as high as a door, one half of it pushed behind the other.)
	if (room === "garden")
		return [
			// (Its rails are as high as a wall to feet so small: they are let into the floor.)
			put("H06_french_window", 420, END + 50, -42, 0, {
				drawn: { "pane-left": [792, 0, 0] },
			}),
			put("P04_sheer_curtain", 830, END + 170, 1985, 0, {
				as: { sheer: "upholstery", "sheer-hem": "upholstery" },
			}),
		];
	const { x, y, turn } = out.steps.at(-1)!;
	const degrees = (-turn * 180) / Math.PI;
	if (room !== "entry")
		return [
			// (It opens to the right: the beds stand on the left.)
			put("H04_room_door", x, y, -2, degrees, {
				mirrored: true,
				swing: { leaf: [-394, -22, degrees - 94] },
			}),
		];
	const aside = 135;
	return [
		put(
			"E04_front_door",
			x + aside * Math.cos(turn),
			y - aside * Math.sin(turn),
			// (So is its sill, all but what one steps over.)
			SILL - 18,
			degrees,
			{ swing: { leaf: [-560, 26, 100] } },
		),
	];
}
