/**
 * Rooms: from a few values to a plan, in which every window has its own place and which may be changed by hand, and from
 * a plan to the shell of the room and to how light goes about in it. No three.js and no names of stuffs that mean
 * anything here (docs/rooms.md).
 */
import type { Asked, RoomPlan } from "./kinds";
import { planned } from "./planned";
import { type Shell, shellOf } from "./shell";
import { sound } from "./sound";

export { ceilingOf } from "./ceiling";
export { BEND, gateIn, HEAD, PLANE, railsOf, trackOf } from "./gates";
export {
	type Asked,
	type Ceiling,
	ceilings,
	type DoorKind,
	doors,
	type Finish,
	gates,
	type Head,
	heads,
	type Lamp,
	type LampKind,
	lampKinds,
	type Opening,
	type P,
	type Pillar,
	type PillarKind,
	pillarKinds,
	ranges,
	type RoomPlan,
	shapes,
	suns,
	type Wall,
	type WindowKind,
	windows,
} from "./kinds";
export { fills, type Light, lightsOf, type Sight, sightOf } from "./light";
export {
	edges,
	endOf,
	framed,
	isCircle,
	outlineOf,
	type Shaped,
} from "./openings";
export { boundsOf, inside, toWalls, type WallAt, wallAt } from "./outline";
export {
	type Frame,
	moved,
	onItself,
	type Piece,
	placed,
	type Role,
} from "./pieces";
export { type Filled, leadsIn, type Shell } from "./shell";

/** The plan of a room that is asked for so. The same values and seed make the same. */
export function plan<S extends string>(
	asked: Asked<S>,
	seed: number,
): RoomPlan<S> {
	const made = planned(asked, seed);
	sound(made);
	return made;
}
/** The shell of a room out of its plan, whoever wrote that: what no room can be built from is told of. */
export function shell<S extends string>(plan: RoomPlan<S>): Shell<S> {
	sound(plan);
	return shellOf(plan);
}
