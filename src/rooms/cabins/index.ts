/**
 * The insides of vehicles out of values: the cabin of an aeroplane, a coach of a train, and a wagon for goods. As with a
 * room (../index.ts) a plan comes from a few values (./values.ts), which is plain data and may be changed by hand, and
 * from that all that there is to draw. No three.js (docs/cabins.md).
 */
import { overAt, shellOf } from "../../algorithms/cabins";
import type { Mesh } from "../../algorithms/mesh";
import {
	createPieces,
	moved,
	onItself,
	type Piece,
} from "../../algorithms/rooms/pieces";
import type { V } from "../../algorithms/vector";
import type { RoomStuff } from "../../parts/rooms/kinds";
import { barrel } from "../../things/barrel";
import { carbench } from "../../things/carbench";
import { crate } from "../../things/crate";
import type { Making, Thing } from "../../things/kit/thing";
import { lamp } from "../../things/lamp";
import { luggagerack } from "../../things/luggagerack";
import { podseat } from "../../things/podseat";
import { rowseat } from "../../things/rowseat";
import { strap } from "../../things/strap";
import type { Hung, Planned, Room } from "../index";
import { fromUnder } from "../under";
import { fan, pole } from "./fittings";
import { coachPlan } from "./coach";
import type { CabinPlan, ThingIn, Vehicle } from "./kinds";
import { planePlan } from "./plane";
import { boxOf } from "./light";
import { cabinAsked } from "./values";
import { wagonPlan } from "./wagon";

export { type CabinPlan, type Item, type Vehicle, vehicles } from "./kinds";
export { cabinAsked, cabinStyles, cabinValues, cabinValuesIn } from "./values";
export { type CabinView, viewNames, viewsOf } from "./views";

/** A seat in it: where one sits, and which way one looks from there, turned as things are. */
export type Seat = { at: V; turn: number };
/** What stands on its floor, as boxes along x and z. */
export type Footing = {
	is: ThingIn;
	at: readonly [x: number, z: number];
	half: readonly [x: number, z: number];
	low: number;
	high: number;
};
/** A vehicle's inside, with a plain room of its size for its light to be reckoned by. */
export type Cabin = Room & {
	plan: Planned;
	cabin: CabinPlan;
	seats: readonly Seat[];
	footings: readonly Footing[];
};

/** The plan of one: `asked` is any of its values, and what is usual in its style does for the rest. */
export function planCabin(
	vehicle: Vehicle,
	asked: Readonly<Record<string, unknown>> = {},
	seed = 1,
): CabinPlan {
	if (vehicle === "plane") return planePlan(cabinAsked(vehicle, asked), seed);
	if (vehicle === "coach") return coachPlan(cabinAsked(vehicle, asked), seed);
	if (vehicle === "wagon") return wagonPlan(cabinAsked(vehicle, asked), seed);
	throw new RangeError(
		`there is no ${String(vehicle)}: there are plane, coach, wagon`,
	);
}

const things = {
	rowseat,
	podseat,
	carbench,
	strap,
	luggagerack,
	crate,
	barrel,
	lamp,
} as unknown as Record<ThingIn, Making>;
/** What stands on the floor and takes light from it. */
const stands: readonly ThingIn[] = [
	"rowseat",
	"podseat",
	"carbench",
	"crate",
	"barrel",
];

/** So many lights can be reckoned with. */
const LAMPS = 8;
/** Tells of what is wrong with a plan beside its shell, of which shellOf tells. */
function sound({ items, light }: CabinPlan) {
	const isNumber = (own: unknown) => Number.isFinite(own);
	const isPlace = (own: unknown) =>
		Array.isArray(own) && own.length === 3 && own.every(isNumber);
	for (const [i, item] of items.entries()) {
		const tell = (what: string) => {
			throw new RangeError(`item ${i}, a ${String(item.is)}: ${what}`);
		};
		if (item.is === "board") {
			if (!isPlace(item.low) || !isPlace(item.high))
				tell("its low and high are three numbers each");
			if (item.low.some((low, k) => low >= item.high[k]!))
				tell("its low is not below its high");
		} else if (item.is === "pole") {
			if (!isPlace(item.from) || !isPlace(item.to) || !(item.thick > 0))
				tell("it goes from three numbers to three, and is thick");
		} else if (!isPlace(item.at) || !isNumber(item.turn))
			tell("its place is three numbers, and its turn is one");
	}
	if (light.at.length > LAMPS || !light.at.every(isPlace))
		throw new RangeError(
			`there are ${light.at.length} lights: up to ${LAMPS}, at three numbers each, can be reckoned with`,
		);
}

/** All that there is of one out of its plan, whoever wrote that. */
export function buildCabin(cabin: CabinPlan): Cabin {
	const { shell, items, light } = cabin;
	sound(cabin);
	const out = createPieces<RoomStuff>();
	const known = new Map<string, Thing>();
	const all: Piece<RoomStuff>[] = [...shellOf(shell)];
	const seats: Seat[] = [];
	const footings: Footing[] = [];
	const lies = (shape: Mesh, grain: 0 | 1 | 2 = 0): Mesh => ({
		...shape,
		extra: { on: onItself(shape, grain) },
	});
	for (const item of items) {
		if (item.is === "board") {
			const { stuff, low, high, over } = item;
			if (!over) {
				out.boards("board", stuff, [[low, high]], undefined, 0.003);
				continue;
			}
			const own = createPieces<RoomStuff>();
			own.boards("board-over", stuff, [[low, high]], undefined, 0.003);
			for (const it of own.all)
				all.push({ ...it, role: "wall", shape: fromUnder(it.shape) });
			continue;
		}
		if (item.is === "pole") {
			out.add("pole", "solid", item.stuff, lies(pole(item), 1));
			continue;
		}
		if (item.is === "fan") {
			for (const { stuff, shape } of fan(item))
				out.add("fan", "solid", stuff, lies(shape));
			continue;
		}
		const {
			is,
			asked,
			at: [x, y, z],
			turn,
		} = item;
		const key = `${is} ${JSON.stringify(asked)}`;
		const make = Object.hasOwn(things, is) ? things[is] : undefined;
		if (!make) throw new RangeError(`no ${String(is)} stands in a vehicle`);
		const thing = known.get(key) ?? make(asked);
		known.set(key, thing);
		const frame = { at: [x, z] as const, turn };
		for (const { name, stuff, shape } of thing.parts)
			all.push({
				name: `${is}-${name}`,
				role: "solid",
				stuff: is === "lamp" && name === "light" ? "lit-glass" : stuff,
				shape: moved(lies(shape), frame, y),
			});
		const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
		for (const [a, b, c] of thing.seats ?? [])
			seats.push({
				at: [x + a * cos + c * sin, y + b, z - a * sin + c * cos],
				turn,
			});
		if (stands.includes(is) && y < 0.01) {
			const [w, h, d] = thing.size;
			// (What is round is as wide however it is turned.)
			const [c, s] = is === "barrel" ? [1, 0] : [Math.abs(cos), Math.abs(sin)];
			footings.push({
				is,
				at: [x, z],
				half: [(w * c + d * s) / 2, (w * s + d * c) / 2],
				low: is === "rowseat" ? 0.3 : 0,
				high: h,
			});
		}
	}
	const over = ([x]: readonly [number, number]) => overAt(shell.section, x);
	const lamps = light.at.map((at): Hung => ({
		kind: "tube",
		at,
		round: light.round,
		light: { colour: light.colour, much: light.much },
	}));
	return {
		plan: boxOf(cabin),
		pieces: [...all, ...out.all],
		lamps,
		over,
		cabin,
		seats,
		footings,
	};
}
