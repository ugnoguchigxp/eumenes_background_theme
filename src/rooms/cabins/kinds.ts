/** The plan of a vehicle's inside: its shell, and all that stands and hangs in it, each thing with its own values and place. */
import type { ShellPlan } from "../../algorithms/cabins";
import type { V } from "../../algorithms/vector";
import type { RoomStuff } from "../../parts/rooms/kinds";

export const vehicles = ["plane", "coach", "wagon"] as const;
export type Vehicle = (typeof vehicles)[number];
export type Rgb = readonly [number, number, number];

/** The things (../../things) that may stand or hang in it. */
export const thingsIn = [
	"rowseat",
	"podseat",
	"carbench",
	"strap",
	"luggagerack",
	"crate",
	"barrel",
	"lamp",
] as const;
export type ThingIn = (typeof thingsIn)[number];
export type Item =
	| {
			is: ThingIn;
			asked: Readonly<Record<string, string | number>>;
			at: V;
			/** Radians to the left, as seen from above: 0 looks towards whoever looks in. */
			turn: number;
	  }
	/** A board from corner to corner. `over`: it is overhead, and not seen from above. */
	| { is: "board"; stuff: RoomStuff; low: V; high: V; over?: true }
	| { is: "pole"; stuff: RoomStuff; from: V; to: V; thick: number }
	/** `at`: where it is fixed to the ceiling. */
	| { is: "fan"; stuff: RoomStuff; at: V; wide: number; turn: number };

export type CabinPlan = {
	vehicle: Vehicle;
	shell: ShellPlan<RoomStuff>;
	items: readonly Item[];
	/** Where light comes from besides the windows, no more than eight of them, and how much all together. */
	light: { at: readonly V[]; round: number; colour: Rgb; much: number };
	/** How far from the middle one walks along it. */
	aisles: readonly number[];
	/** What was asked for and has no room there, in words. */
	told: readonly string[];
};
