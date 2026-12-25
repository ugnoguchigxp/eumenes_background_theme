import {
	defaultSceneryChoice,
	type SceneryChoice,
} from "../../parts/climate/choice";
import type { Pace } from "../../parts/walking/walker";

/** On foot or jogging: there are too many steps for a bike. */
export const montPaces = ["walk", "jog"] as const satisfies readonly Pace[];
export type MontPace = (typeof montPaces)[number];
/** Where the way is taken up: on the bridge, in the street, before the church, in the floors under it, or on the ramparts. */
export const montPlaces = [
	"bridge",
	"village",
	"church",
	"below",
	"ramparts",
] as const;
export type MontPlace = (typeof montPlaces)[number];
/** The part of the way that each begins with (scripts/mont/route.py). */
export const partOf: Record<MontPlace, string> = {
	bridge: "bridge",
	village: "village",
	church: "terrace",
	below: "guests",
	ramparts: "ramparts",
};
/** What the visitor chose: the time, season and weather, how they go, and from where. */
export type MontChoice = SceneryChoice & { pace: MontPace; place: MontPlace };
export const defaultMontChoice: MontChoice = {
	...defaultSceneryChoice,
	pace: "walk",
	place: "bridge",
};
