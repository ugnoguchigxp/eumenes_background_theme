/**
 * A walk through someone's house by one who is as small as a thumb: what every file of it agrees on. The house is
 * written in millimetres, as one measures it; the walk goes on in its own metres, in which everything there is
 * thirty-two times as large, and the walker as large as ever.
 */
import type { Plan, Road, Section } from "../../../parts/town/kinds";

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
/** What lies along the way: a room, and then the gap to the next, under a piece of furniture or through a door. */
export const districts = [...rooms, "gap"] as const;
export type District = (typeof districts)[number];
export type HouseRoad = Road<District>;

/** Metres of a room and of a gap; in the middle of a gap so many of them bend, and by how much. */
export const LONG = 72;
export const GAP = 24;
export const BEND = { over: 12, by: 0.24 } as const;
/** Metres that a room goes on beyond its length to the wall at either end: the rest of a gap lies within the walls. */
export const PAST = 3;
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

/** How the way goes through the house (../street.ts): straight through each room, and every time it finds it otherwise. */
export const plan: Plan<District> = {
	sections,
	round: () => rooms.flatMap((room) => [room, "gap"] as const),
	straight: () => LONG,
	steep: () => 0,
	single: (district) =>
		district === "gap"
			? { long: GAP, rise: 0, bent: BEND }
			: { long: LONG, rise: 0 },
	sets: (district) =>
		district === "gap" ? [0] : Array.from({ length: SETS }, (_, i) => i),
};

/** How one gets out of a room and into the next: so wide and so high is the hole in the wall, in millimetres. */
export type Doorway = { wide: number; high: number; kind: DoorwayKind };
export type DoorwayKind = "door" | "low" | "shelf" | "hatch" | "hedge";
const doorways: Readonly<Record<DoorwayKind, Doorway>> = {
	/** A door that stands open, or a window as high as one. */
	door: { kind: "door", wide: 780, high: 2030 },
	/** Below something that hangs on the wall or stands on legs. */
	low: { kind: "low", wide: 560, high: 176 },
	/** Through a shelf, where a few books are missing. */
	shelf: { kind: "shelf", wide: 330, high: 262 },
	/** Where the dishes are handed through. */
	hatch: { kind: "hatch", wide: 520, high: 470 },
	/** Through a gate in the garden. */
	hedge: { kind: "hedge", wide: 780, high: 1500 },
};
/** Out of a room, by what comes after it. */
const outOf: Readonly<Record<Room, Partial<Record<Room, DoorwayKind>>>> = {
	bedroom: { kids: "door", bedroom: "door" },
	kids: { study: "low", kids: "door" },
	study: { living: "shelf", study: "shelf" },
	living: { kitchen: "hatch", living: "shelf" },
	kitchen: { entry: "low", kitchen: "hatch" },
	entry: { garden: "door", entry: "low" },
	garden: { bedroom: "door", garden: "hedge" },
};
export const doorwayOf = (from: Room, to: Room): Doorway =>
	doorways[outOf[from][to] ?? "low"];
