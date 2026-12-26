/**
 * A cockpit out of values, for people to play in: what is built in is there to be told from across the room, and none of
 * it is an instrument that anybody could read; nothing is made of the aeroplane's outside. As with a room (../index.ts)
 * this is plain data, without three.js (docs/cabins.md).
 */
import {
	type NosePlan,
	noseOf,
	outlineOf,
	overNose,
	type Ring,
} from "../../algorithms/cabins";
import type { Opening } from "../../algorithms/rooms";
import type { Piece } from "../../algorithms/rooms/pieces";
import type { V } from "../../algorithms/vector";
import type { RoomStuff } from "../../parts/rooms/kinds";
import type { Planned, Room } from "../index";
import {
	BACK,
	CONSOLE,
	DOOR,
	fitted,
	FRONT,
	LEDGE,
	LOCKER,
	SIDE,
} from "./fittings";
import { cockpitAsked, type CockpitValues } from "./values";

export { CONSOLE, LEDGE, LOCKER } from "./fittings";
export {
	cockpitAsked,
	cockpitStyles,
	cockpitValues,
	type CockpitValues,
} from "./values";

/** How high the ceiling is. */
const TOP = 2.28;
/** From where to where up the windows go, with their frames. */
const [SILL, HEAD] = [0.92, 1.86] as const;
const RIM = 0.045;

const colours = {
	white: [0.94, 0.96, 0.96],
	warm: [1, 0.85, 0.64],
	blue: [0.62, 0.78, 1],
	red: [1, 0.5, 0.4],
} as const satisfies Record<CockpitValues["light"], V>;

/** Its walls from the floor to the ceiling, for one so wide: a little narrower at the floor, and leaning in over the windows. */
function ringsOf(wide: number): Ring[] {
	const w = wide / 2;
	const k = w / 1.65;
	return [
		{
			high: 0,
			half: [
				[w - 0.2, BACK],
				[w - 0.2, 0.3],
				[w - 0.42, 1.2],
				[0.64 * k, 1.74],
				[0, 1.9],
			],
		},
		{
			high: 0.42,
			half: [
				[w - 0.04, BACK],
				[w - 0.04, 0.32],
				[w - 0.3, 1.24],
				[0.7 * k, 1.82],
				[0, 1.98],
			],
		},
		{
			high: SILL,
			half: [
				[w, BACK],
				[w, 0.35],
				[w - 0.27, FRONT],
				[0.72 * k, 1.85],
				[0, 2.02],
			],
		},
		{
			high: HEAD,
			half: [
				[w - 0.24, BACK],
				[w - 0.24, 0.22],
				[w - 0.5, 0.92],
				[0.6 * k, 1.36],
				[0, 1.47],
			],
		},
		{
			high: 2.13,
			half: [
				[w - 0.5, BACK],
				[w - 0.5, 0.14],
				[w - 0.72, 0.7],
				[0.47 * k, 1],
				[0, 1.08],
			],
		},
		{
			high: TOP,
			half: [
				[w - 0.85, BACK],
				[w - 0.85, 0.06],
				[w - 1.02, 0.48],
				[0.34 * k, 0.7],
				[0, 0.76],
			],
		},
	];
}

function noseFor(own: CockpitValues): NosePlan<RoomStuff> {
	const { lining, trim, floor, sideWindows } = own;
	const ceiling = lining === "paint-green" || lining === "sage-wall";
	return {
		rings: ringsOf(own.wide),
		bands: [
			{ stuff: trim },
			{ stuff: lining },
			{ stuff: lining, glazed: sideWindows === "yes" ? [1, 2, 3] : [2, 3] },
			{ stuff: lining },
			{ stuff: ceiling ? lining : "white-body" },
		],
		windows: { rim: RIM, round: 0.07, deep: 0.05, frame: lining },
		door: { ...DOOR, open: own.doorOpen, stuff: "white-body" },
		floor,
		ceiling: ceiling ? lining : "white-body",
		round: { stuff: "black-steel", from: FRONT },
	};
}

/** A plain room of its outline, with its windows, for its light to be reckoned by (../../algorithms/rooms/light.ts). */
function plainOf({ rings, bands, door }: NosePlan<RoomStuff>): Planned {
	const at = rings.findIndex(({ high }) => high === SILL);
	const { glazed = [], stuff } = bands[at]!;
	const [low, head] = [rings[at]!, rings[at + 1]!];
	const many = low.half.length - 1;
	const wallOf = (i: number): { openings: Opening<RoomStuff>[] } => {
		if (!glazed.includes(i)) return { openings: [] };
		const [a, b] = [low.half[i]!, low.half[i + 1]!];
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		return {
			openings: [
				{
					is: "window",
					kind: "fixed",
					at: long / 2,
					wide: long - 2 * RIM,
					low: SILL + RIM,
					high: head.high - SILL - 2 * RIM,
					head: "flat",
				},
			],
		};
	};
	const faces = Array.from({ length: many }, (_, i) => i);
	return {
		outline: outlineOf(low),
		high: TOP,
		thick: 0.06,
		ceiling: { kind: "flat", rise: 0, way: 0 },
		walls: [
			{ openings: [] },
			...faces.map(wallOf),
			...faces.toReversed().map(wallOf),
		],
		pillars: [],
		lamps: [],
		finish: {
			wall: stuff,
			floor: bands[0]!.stuff,
			ceiling: door.stuff,
			trim: stuff,
			skirting: 0,
			casing: 0,
		},
		sun: "front",
		told: [],
	};
}

/** What stands on its floor, as boxes along x and z. */
type Footing = {
	at: readonly [x: number, z: number];
	half: readonly [x: number, z: number];
	low: number;
	high: number;
};
export type Cockpit = Room & {
	own: CockpitValues;
	footings: readonly Footing[];
	/** What things can lie on, by how high it is and how far it goes. */
	tops: readonly (readonly [low: V, high: V])[];
};

export function buildCockpit(
	asked: Readonly<Record<string, unknown>> = {},
): Cockpit {
	const own = cockpitAsked(asked);
	const nose = noseFor(own);
	const plan = plainOf(nose);
	const pieces: Piece<RoomStuff>[] = [...noseOf(nose), ...fitted(own)];
	const colour = colours[own.light];
	const lamp = (at: V, much: number, round = 0.12) => ({
		kind: "flush" as const,
		at,
		round,
		light: { colour, much },
	});
	const half = own.wide / 2;
	const box = ([low, high]: readonly [V, V]): Footing => ({
		at: [(low[0] + high[0]) / 2, (low[2] + high[2]) / 2],
		half: [(high[0] - low[0]) / 2, (high[2] - low[2]) / 2],
		low: 0,
		high: high[1],
	});
	const [console, locker] = [CONSOLE, LOCKER(half)];
	return {
		// (Its floor is laid as that of a room is.)
		plan: { ...plan, finish: { ...plan.finish, floor: own.floor } },
		pieces,
		lamps: [
			lamp([0.5, TOP - 0.1, -1.15], 0.7),
			lamp([-0.5, TOP - 0.1, -1.15], 0.7),
			lamp([0, TOP - 0.2, 0.15], 0.6),
			// (What the panel sheds on whoever sits at it.)
			lamp([0, 0.98, 1.12], 0.34, 0.3),
		],
		over: (at) => overNose(nose, at),
		own,
		footings: [console, locker, SIDE(half, -1), SIDE(half, 1)].map(box),
		tops: [console, locker, LEDGE(half)],
	};
}
