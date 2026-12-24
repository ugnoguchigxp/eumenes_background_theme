/**
 * What an area that one can keep to (./environment.ts) is made of, where it is more than the one district it is
 * called by: these, over and over in this order.
 */
import type { District as GardenDistrict } from "../../parts/garden/tour";
import type { District as HangarDistrict } from "../../parts/hangar/kinds";
import type { District as CityDistrict } from "../../parts/megacity/kinds";
import type { WalkArea } from "./environment";
import type { District as HouseDistrict, Room } from "./tiny/kinds";

/** Along the canal, and over it to the other bank. */
export const quayside: readonly CityDistrict[] = ["quay", "bridge"];
/** Nothing there comes right after itself: a passage lies between, and out of the command room the way goes down. */
export const hangarAreas: Readonly<
	Record<Exclude<WalkArea<"hangar">, "auto">, readonly HangarDistrict[]>
> = {
	gantry: ["gantry", "passage"],
	floor: ["floor", "passage"],
	guns: ["guns", "passage"],
	command: ["command", "descent", "passage"],
	scrap: ["scrap", "passage"],
};
/** From one court's veranda to the next one goes by a corridor; other paths come to a gate before they begin anew. */
export const gardenAreas: Readonly<
	Record<Exclude<WalkArea<"garden">, "auto">, readonly GardenDistrict[]>
> = {
	gate: ["gate"],
	court: ["court", "corridor"],
	pond: ["pond", "gate"],
	pagoda: ["pagoda", "gate"],
	bamboo: ["bamboo"],
	cedars: ["cedars", "gate"],
};
/** From a room of the house one always comes through a gap, be it back into the same. */
export const tinyArea = (room: Room): readonly HouseDistrict[] => [room, "gap"];
