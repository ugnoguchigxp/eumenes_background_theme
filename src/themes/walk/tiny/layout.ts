/**
 * How a room is written down: in millimetres, `x` to the right of the way, `y` on along it from where the room begins,
 * and `z` up from what one walks on. A thing that is turned by nothing looks as it does in its file from there: what
 * is its front looks back at who comes. Turns are degrees, to the left as seen from above.
 */
import type { StuffName } from "../../../parts/household/kinds";
import type { ThingName } from "../../../parts/household/load";
import { across, MM, spans, type Doorway, type Space } from "./kinds";

export type Place = readonly [x: number, y: number, z: number];
/** Where a room's walls stand across the way: the one that one comes in by, and the one that one leaves it by. */
export function wallsOf(space: Space): readonly [number, number] {
	if (space === "hall") return [0, across.on];
	const { before, long } = spans[space];
	return [-before / MM, (long - before) / MM];
}

/** One of the household's things, set down. */
export type Put = {
	file: ThingName;
	at: Place;
	turn?: number;
	/** It leans, before it is turned: round this way through its foot, by so many degrees. */
	tilt?: readonly [x: number, y: number, z: number, by: number];
	/** Only these parts of it, or all but these. */
	only?: readonly string[];
	without?: readonly string[];
	/** Parts that turn on a hinge standing at x and y of the thing, by so many degrees; or are drawn out so far. */
	swing?: Readonly<Record<string, readonly [x: number, y: number, by: number]>>;
	drawn?: Readonly<Record<string, Place>>;
	/** Its left is its right: a door hung on the other side. */
	mirrored?: true;
	/** Of other stuffs than its own: another book, another shirt. */
	as?: Partial<Record<StuffName, StuffName>>;
	/** The wind moves it: what hangs by its lower end, what grows by its upper one. */
	sways?: "hung" | "grown";
	/** So many times its own size: only of what grows. */
	size?: number;
	/** Its dew has formed. */
	dewy?: true;
	/** It is cut off before the one place along the way and after the other: a floor of whole pieces, half a door. */
	cut?: readonly [from: number, to: number];
};
/** A plain piece of the house, between two corners: a shelf, a step, a skirting. */
export type Board = {
	stuff: StuffName;
	low: Place;
	high: Place;
	/** How far its edges are broken. */
	edge?: number;
	/** The way its grain runs; its longest by itself. */
	along?: "x" | "y" | "z";
};
/** Glass in a wall, or no glass but an open door: light comes in there. */
export type Pane = {
	/** The one to the right, or the one at the room's end or at its beginning. */
	wall: "right" | "end" | "start";
	/** Along the wall (y in the one to the right, x in the others), and up from the way. */
	from: number;
	to: number;
	low: number;
	high: number;
	/** How many upright bars it has, and how much light its curtain lets through: 1 without one. */
	bars: number;
	clear: number;
	/** It is a way out of doors that one goes through: one sees the garden itself there. */
	door?: true;
};
export type Lamp = {
	at: Place;
	/** Millimetres across, how bright it is, and which way it shines: down, or all round. */
	wide: number;
	bright: number;
	shines: "down" | "round";
};
/** A room as it is found once: its walls, and all that is in it. */
export type Layout = {
	/** To the walls on either side. */
	left: number;
	right: number;
	/** How far the floor lies below what one walks on, and how high the room is over its floor. */
	drop: number;
	high: number;
	/** What the walls and the floor are made of. */
	wall: StuffName;
	floor: StuffName;
	/** It is the garden: the sky is over it, and its walls are the house's outside. */
	open?: true;
	panes: readonly Pane[];
	lamp: Lamp;
	boards: readonly Board[];
	puts: readonly Put[];
	/** Where a single drop of water is left. */
	drops?: readonly Place[];
	/** Where something hot steams. */
	steam: readonly Place[];
};
/** How high the wall between two gardens is. */
export const GATE = 1640;
/** What the year does to a garden. */
export const seasons = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof seasons)[number];
/** What a room is laid out for. */
export type Asked = {
	random: () => number;
	set: number;
	/** How one comes in, and how one leaves it. */
	into: Doorway;
	out: Doorway;
	season: Season;
};
export type Layer = (asked: Asked) => Layout;
export type Layers = Readonly<Record<Space, Layer>>;

/** A group of things that belong together, set down as one: turned round `at`. */
export function group(
	at: Place,
	turn: number,
	puts: readonly Put[],
): readonly Put[] {
	const by = (turn * Math.PI) / 180;
	const [c, s] = [Math.cos(by), Math.sin(by)];
	return puts.map((put) => ({
		...put,
		at: [
			at[0] + c * put.at[0] - s * put.at[1],
			at[1] + s * put.at[0] + c * put.at[1],
			at[2] + put.at[2],
		],
		turn: (put.turn ?? 0) + turn,
	}));
}
/** A thing, where it stands and how it is turned. */
export const put = (
	file: ThingName,
	x: number,
	y: number,
	z = 0,
	turn = 0,
	more?: Partial<Put>,
): Put => ({ file, at: [x, y, z], turn, ...more });
export const board = (
	stuff: StuffName,
	low: Place,
	high: Place,
	more?: Partial<Board>,
): Board => ({ stuff, low, high, ...more });
/** One of them, by chance. */
export const oneOf = <T>(random: () => number, of: readonly T[]) =>
	of[Math.floor(random() * of.length)]!;
/** So many different ones of them, by chance. */
export function someOf<T>(
	random: () => number,
	count: number,
	of: readonly T[],
) {
	const left = [...of];
	return Array.from(
		{ length: Math.min(count, of.length) },
		() => left.splice(Math.floor(random() * left.length), 1)[0]!,
	);
}
/** A number between two, by chance. */
export const from = (random: () => number, least: number, most: number) =>
	least + random() * (most - least);
