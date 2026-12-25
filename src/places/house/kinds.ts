/**
 * A walk through someone's house by one who is as small as a thumb: what every file of it agrees on. The house is
 * written in millimetres, as one measures it; the walk goes on in its own metres, in which everything there is
 * thirty-two times as large, and the walker as large as ever.
 */
import type { Plan, Road, Section } from "../../parts/town/kinds";

/** Metres of the walk to a millimetre of the house: eyes 1.6 m up are 5 cm over the floor. */
export const MM = 0.032;
/** The rooms, in the order in which one comes through them; out of the garden one is back in the bedroom. */
export const rooms = [
	"bedroom",
	"kids",
	"study",
	"living",
	"kitchen",
	"entry",
	"garden",
] as const;
export type Room = (typeof rooms)[number];
/** What has walls of its own: the rooms, and the hall that some of them lie on. */
export const spaces = [...rooms, "hall"] as const;
export type Space = (typeof spaces)[number];
/** What lies along the way: a room or the hall, and then the wall to the next, with a door in it. */
export const districts = [...spaces, "wall"] as const;
export type District = (typeof districts)[number];
export type HouseRoad = Road<District>;

/** Metres through a wall. */
export const WALL = 4;
/** Metres that one goes through the hall: over to a door further to the side, by a bend and as much of one back. */
const OVER = { long: 34, by: 1.1 } as const;
/** Where one comes to in the hall, in millimetres on across it and to the side. */
export const across = Array.from({ length: OVER.long }, (_, i) => {
	const half = OVER.long / 2;
	const on = i + 0.5;
	return (OVER.by / half) * (on < half ? on : OVER.long - on);
}).reduce(
	({ on, aside }, heading) => ({
		on: on + Math.cos(heading) / MM,
		aside: aside + Math.sin(heading) / MM,
	}),
	{ on: 0, aside: 0 },
);
/**
 * How long each is along the way, in metres from wall to wall, and how many of them lie before the place that it is
 * written down from. Where one climbs on a table and down again it is all the longer.
 */
export const spans: Readonly<Record<Space, { before: number; long: number }>> =
	{
		bedroom: { before: 3, long: 78 },
		kids: { before: 7, long: 84 },
		study: { before: 18, long: 108 },
		living: { before: 18, long: 108 },
		kitchen: { before: 36, long: 141 },
		entry: { before: 14, long: 89 },
		garden: { before: 3, long: 78 },
		hall: { before: 0, long: OVER.long },
	};

/**
 * Up or down so many millimetres between two places along a room, evenly but for so much of it at either end, where it
 * is rounded: as the things are that one goes on there (scripts/household/slopes.py).
 */
type Climb = { from: number; to: number; by: number; round: number };
/** Up something soft or steep on a table 38 cm high, and on the counter. */
const [SOFT, STEEP] = [0.16, 0.1];
const onTheTable: readonly Climb[] = [
	{ from: -470, to: 90, by: 380, round: SOFT },
	{ from: 1960, to: 2520, by: -380, round: SOFT },
];
const climbs: Partial<Record<Space, readonly Climb[]>> = {
	study: onTheTable,
	living: onTheTable,
	kitchen: [
		{ from: -1050, to: 80, by: 850, round: STEEP },
		{ from: 2070, to: 3200, by: -850, round: STEEP },
	],
	// Down from the hall's floor to the tiles where the shoes stand.
	entry: [{ from: 200, to: 400, by: -60, round: 0 }],
	// Up on the boards before the window.
	garden: [{ from: 1900, to: 2100, by: 60, round: 0 }],
};
/** How high the place is that a room is written down from, over the floor that one comes in on: a table, if one goes on over one. */
export const levels: Readonly<Record<Space, number>> = {
	bedroom: 0,
	kids: 0,
	study: 380,
	living: 380,
	kitchen: 850,
	entry: -60,
	garden: 0,
	hall: 0,
};
/** How much of a climb lies behind one who has gone so much of its way. */
export function rises(way: number, round: number) {
	if (way <= 0) return 0;
	if (way >= 1) return 1;
	const steep = 1 / (1 - round);
	if (way < round) return (steep * way * way) / (2 * round);
	if (way > 1 - round) return 1 - (steep * (1 - way) ** 2) / (2 * round);
	return steep * (way - round / 2);
}
/** How high one goes there, `y` millimetres along a room, over the floor that one came in on. */
export const climbedAt = (space: Space, y: number) =>
	(climbs[space] ?? []).reduce(
		(sum, { from, to, by, round }) =>
			sum + by * rises((y - from) / (to - from), round),
		0,
	);
/** So many ways there are to find a room. */
export const SETS = 3;
/** Metres to either side of the way, and up from it, in which nothing stands: one walks there, and is seen walking. */
export const CLEAR = { half: 1.8, high: 3 } as const;

const section = (sort: number, roofed: boolean): Section => ({
	closed: CLEAR.half,
	right: CLEAR.half,
	far: 0,
	beyond: "wall",
	...(roofed && { roof: 70 }),
	sort,
	eaves: 70,
});
export const sections = Object.fromEntries(
	districts.map((district, i) => [district, section(i, district !== "garden")]),
) as Record<District, Section>;

/** Between these one goes over the hall; the others lie wall to wall. */
const overHall: readonly Room[] = ["bedroom", "study", "kitchen"];
/** How the way goes through the house (../town/street.ts): straight through each room, which it finds otherwise every time. */
export const plan: Plan<District> = {
	sections,
	round: () =>
		rooms.flatMap((room): District[] =>
			overHall.includes(room) ? [room, "wall", "hall", "wall"] : [room, "wall"],
		),
	straight: () => WALL,
	steep: () => 0,
	single(district) {
		if (district === "wall") return { long: WALL, rise: 0 };
		const { before, long } = spans[district];
		if (district === "hall")
			return { long, rise: 0, bent: { over: long, by: OVER.by, again: true } };
		return {
			long,
			rise: 0,
			climbs: (at) => climbedAt(district, (at - before) / MM) * MM,
		};
	},
	sets: (district) =>
		district === "wall" ? [0] : Array.from({ length: SETS }, (_, i) => i),
};
/** One of the rooms over and over: out of it over the hall and in again, or from one garden into the next. */
export const alone = (room: Room): readonly District[] =>
	room === "garden" ? [room, "wall"] : [room, "wall", "hall", "wall"];

/** What one goes through from one room into the next. */
export type DoorwayKind = "door" | "opening" | "front" | "window" | "gate";
/** The hole in the wall, in millimetres to the right of the way, and up from the floor. */
export type Doorway = {
	kind: DoorwayKind;
	from: number;
	to: number;
	high: number;
};
const doorways: Readonly<Record<DoorwayKind, Doorway>> = {
	/** A door of wood that stands open. */
	door: { kind: "door", from: -430, to: 430, high: 2070 },
	/** Between two rooms that are lived in as one. */
	opening: { kind: "opening", from: -620, to: 620, high: 2100 },
	/** The front door, with a strip of glass beside it. */
	front: { kind: "front", from: -465, to: 735, high: 2136 },
	/** Two panes as high as a door: one is pushed behind the other. */
	window: { kind: "window", from: -430, to: 1270, high: 2008 },
	/** In the wall between two gardens. */
	gate: { kind: "gate", from: -390, to: 390, high: 1500 },
};
export function doorwayOf(from: Space, to: Space): Doorway {
	if (from === "garden") return doorways[to === "garden" ? "gate" : "window"];
	if (to === "garden") return doorways.front;
	return doorways[from === "living" && to === "kitchen" ? "opening" : "door"];
}
