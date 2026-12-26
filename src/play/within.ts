/** Where in a room (./registered.ts) a lens can be, and what it sees from there. */
import type { Spot, Within } from "./registered";
import { apart, off } from "./ways";

/** Metres that a lens is at the least from a wall, and from what stands there. */
const FREE = 0.3;
/** Metres that something is at the least beside what one sees past it. */
const PAST = 0.12;

/** Whether a place is within such corners. */
export const isIn = (walls: readonly Spot[], [x, z]: Spot) =>
	walls.reduce((is, [ax, az], i) => {
		const [bx, bz] = walls[(i + 1) % walls.length]!;
		const crosses =
			az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az);
		return crosses ? !is : is;
	}, false);
/** Whether there is room for a lens at that place in it. */
export const hasRoom = ({ walls, stands }: Within, at: Spot) =>
	isIn(walls, at) &&
	walls.every((it, i) => off(at, it, walls[(i + 1) % walls.length]!) > FREE) &&
	stands.every(({ from, to, wide }) => off(at, from, to) > wide / 2 + FREE);
/** Whether nothing that stands there is between two places, and no corner of the walls. */
export const seesPast = ({ walls, stands }: Within, eye: Spot, at: Spot) =>
	walls.every(
		(it, i) => apart([eye, at], [it, walls[(i + 1) % walls.length]!]) > PAST,
	) &&
	stands.every(
		({ from, to, wide }) => apart([eye, at], [from, to]) > wide / 2 + PAST,
	);
