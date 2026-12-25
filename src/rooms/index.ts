/**
 * Whole rooms: the shell that ../algorithms/rooms makes, with windows, doors, pillars and lamps out of ../things set into
 * it. From a few values (./values.ts) comes a plan, which is plain data and may be changed by hand; from a plan comes all
 * that there is to draw, each piece with the name of its stuff (../parts/rooms/kinds.ts). No three.js (docs/rooms.md).
 */
import {
	type Asked,
	type DoorKind,
	type Frame,
	type Lamp,
	type LampKind,
	lampKinds,
	moved,
	onItself,
	type Opening,
	type Piece,
	placed,
	plan,
	type RoomPlan,
	shell,
	type WindowKind,
} from "../algorithms/rooms";
import type { V } from "../algorithms/vector";
import type { RoomStuff } from "../parts/rooms/kinds";
import { door } from "../things/door";
import type { Making, Thing } from "../things/kit/thing";
import { lamp } from "../things/lamp";
import { pillar } from "../things/pillar";
import { window } from "../things/window";
import { roomAsked, type RoomValues } from "./values";

export {
	roomAsked,
	type RoomValues,
	roomValues,
	type StyleName,
	styleNames,
	styles,
	valuesIn,
} from "./values";

export type Planned = RoomPlan<RoomStuff>;
/** Where the light of a lamp comes from, and how large it is round. */
export type Hung = { kind: LampKind; at: V; round: number };
export type Room = {
	plan: Planned;
	pieces: readonly Piece<RoomStuff>[];
	lamps: readonly Hung[];
	/** How high the ceiling is over a place on the floor. */
	over: (at: readonly [x: number, z: number]) => number;
};

const beams = {
	none: undefined,
	battens: { each: 0.455, size: [0.03, 0.036] },
	beams: { each: 0.95, size: [0.12, 0.16] },
	heavy: { each: 1.8, size: [0.2, 0.26] },
} as const;
const lampStuffs = {
	chandelier: "brass",
	pendant: "black-steel",
	tube: "white-metal",
	flush: "white-metal",
	paper: "black-steel",
	lantern: "vermilion",
	pierced: "brass",
	candles: "iron",
} as const satisfies Record<LampKind, RoomStuff>;

/** What the values come to for whoever plans a room out of them. */
function askedOf(own: RoomValues): Asked<RoomStuff> {
	const under = beams[own.beams];
	return {
		...own,
		head: own.windowHead,
		finish: {
			wall: own.wallStuff,
			floor: own.floorStuff,
			ceiling: own.ceilingStuff,
			trim: own.trimStuff,
			skirting: own.skirting,
			casing: own.casing,
			...(own.dado !== "none" && {
				dado: { stuff: own.dado, high: own.dadoHigh },
			}),
			...(own.crown === "yes" && { crown: true as const }),
			// (Closer together than this they would be a wall of their own.)
			...(own.posts > 0 && {
				posts: { stuff: own.trimStuff, each: Math.max(0.6, own.posts) },
			}),
		},
		...(under
			? { beams: { ...under, stuff: own.trimStuff } }
			: { beams: undefined }),
	} as Asked<RoomStuff>;
}
/** The plan of a room: `asked` is any of the values (./values.ts), and what is usual in its style does for the rest. */
export const planRoom = (
	asked: Readonly<Record<string, unknown>> = {},
	seed = 1,
): Planned => plan(askedOf(roomAsked(asked)), seed);

/** Things that are asked for in the same way are the same: it is made once. */
function once() {
	const known = new Map<string, Thing>();
	return (name: string, make: Making, asked: Record<string, unknown>) => {
		const key = `${name} ${JSON.stringify(asked)}`;
		const own = known.get(key) ?? make(asked);
		known.set(key, own);
		return own;
	};
}
/** A stuff that a room has a better one for: what gives light, and paper that the day comes through. */
const inRoom = (is: "opening" | "lamp", name: string, stuff: RoomStuff) => {
	if (is === "opening") return name.startsWith("paper") ? "lit-paper" : stuff;
	if (name === "light") return "lit-glass";
	return name === "paper" ? "lit-shade" : stuff;
};

/** All that there is of a room out of its plan, whoever wrote that. */
export function buildRoom(plan: Planned): Room {
	const { pieces, openings, sky } = shell(plan);
	const all: Piece<RoomStuff>[] = [...pieces];
	const made = once();
	const set = (
		what: string,
		{ parts }: Thing,
		frame: Frame,
		up: number,
		is: "opening" | "lamp" | "pillar",
	) => {
		for (const { name, stuff, shape } of parts)
			all.push({
				name: `${what}-${name}`,
				role: stuff === "pane" ? "clear" : "solid",
				stuff: is === "pillar" ? stuff : inRoom(is, name, stuff),
				shape: moved(
					{ ...shape, extra: { on: onItself(shape, 0) } },
					frame,
					up,
				),
			});
	};
	for (const { opening, frame } of openings) {
		const own = filled(plan, opening);
		if (!own) continue;
		const { make, asked, back } = own;
		const [x, , z] = placed(frame, [0, 0, back]);
		const at: Frame = { ...frame, at: [x, z] };
		set(opening.is, made(opening.is, make, asked), at, opening.low, "opening");
	}
	for (const { at, kind, wide, stuff } of plan.pillars) {
		// (Under a ceiling that rises it goes on into that, for no gap to be seen.)
		const half = wide * 0.8;
		const high = Math.max(
			...[-half, half].flatMap((x) =>
				[-half, half].map((z) => sky.up([at[0] + x, at[1] + z])),
			),
		);
		const own = made("pillar", pillar as Making, { kind, wide, high, stuff });
		set("pillar", own, { at, turn: 0 }, 0, "pillar");
	}
	const lamps = plan.lamps.map((own) => {
		const [thing, up] = hung(own, sky.up(own.at), made);
		set("lamp", thing, { at: own.at, turn: own.turn ?? 0 }, up, "lamp");
		return lightOf(own, thing, up);
	});
	return { plan, pieces: all, lamps, over: sky.up };
}

/** What a hole in a wall is filled with, and how far back in it that stands. */
function filled(
	{ finish, thick }: Planned,
	{ is, kind, wide, high, head, open = 0, stuff, panes }: Opening<RoomStuff>,
) {
	const own = { kind, wide, high, head, stuff: stuff ?? finish.trim };
	if (is === "window") {
		const many = panes && { across: panes[0], up: panes[1] };
		return {
			make: window as Making,
			asked: { ...own, kind: kind as WindowKind, ...many },
			back: -thick * 0.62,
		};
	}
	if ((kind as DoorKind) === "none") return;
	return { make: door as Making, asked: { ...own, open }, back: 0 };
}

function hung(
	{ kind, drop }: Lamp,
	over: number,
	made: ReturnType<typeof once>,
): [Thing, number] {
	const [, wide] = lampKinds[kind];
	const own = { kind, wide, high: drop, stuff: lampStuffs[kind] };
	return [made("lamp", lamp as Making, own), over - drop];
}
/** The middle of all of it that gives light. */
function lightOf({ kind, at }: Lamp, { parts }: Thing, up: number): Hung {
	const [low, high] = [
		[Infinity, Infinity, Infinity],
		[-Infinity, -Infinity, -Infinity],
	] as const;
	const [from, to] = [[...low], [...high]];
	for (const { name, shape } of parts)
		if (name === "light" || name === "paper")
			for (const [i, v] of shape.position.entries()) {
				from[i % 3] = Math.min(from[i % 3]!, v);
				to[i % 3] = Math.max(to[i % 3]!, v);
			}
	const middle = from.map((v, k) => (v + to[k]!) / 2);
	return {
		kind,
		at: [at[0] + middle[0]!, up + middle[1]!, at[1] + middle[2]!],
		round: Math.max(to[0]! - from[0]!, to[2]! - from[2]!) / 2,
	};
}
