import { readFileSync } from "node:fs";
import {
	readThing,
	thingNames,
	type Household,
} from "../src/parts/household/load";
import { createTownStreet } from "../src/themes/walk/street";
import {
	planRoom,
	roomsOf,
	type RoomPlan,
} from "../src/themes/walk/tiny/house";
import { GAP, LONG, plan, type Room } from "../src/themes/walk/tiny/kinds";
import { layers } from "../src/themes/walk/tiny/rooms";

/** All of the household's things, as the page reads them. */
export const household = Object.fromEntries(
	await Promise.all(
		thingNames.map(async (name) => {
			const bytes = readFileSync(
				new URL(`../src/parts/household/assets/${name}.glb`, import.meta.url),
			);
			return [name, await readThing(new Uint8Array(bytes).buffer)] as const;
		}),
	),
) as Household;

/** Twice round the house, or so many times through one room of it. */
export function planned(seed: number, only?: Room): RoomPlan[] {
	const road = createTownStreet(plan, seed, only && ([only, "gap"] as const));
	return roomsOf(road, 0, 14 * (LONG + GAP) - GAP).map((stretch) =>
		planRoom(road, stretch, layers, "summer"),
	);
}
