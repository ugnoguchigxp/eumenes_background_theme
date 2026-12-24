/**
 * Manhattan as it stood in 2016: every building of the city's own survey, with its roofs and its setbacks, on the
 * island's ground. `readCity(bytes)` reads the island's file, which scripts/manhattan.ts makes; the rest
 * makes shapes of it. What is not measured (what walls are of, how windows are cut, where trees stand) comes of odds
 * and a seed. It reads nothing but the algorithms' own files, and needs no page and no three.js.
 */
export type { Mesh } from "../mesh";
export {
	buildingKinds,
	FAR_STEP,
	groundAt,
	isWithin,
	MARK,
	outlines,
	readCity,
	STEP,
	type BuildingKind,
	type City,
	type CityBuilding,
	type Face,
	type Outline,
	type Relief,
	type Roof,
} from "./city";
export {
	bridgeNames,
	bridgeOf,
	bridges,
	bridgeStuffs,
	type Bridge,
} from "./bridges";
export {
	crowdOf,
	FAR_BLOCK,
	housesBeyond,
	tanksOf,
	treesOf,
	type FarHouse,
	type Tank,
	type Tree,
} from "./cover";
export {
	glassStuffs,
	wallStuffs,
	type CityLook,
	type GlassStuff,
	type WallStuff,
} from "./looks";
export {
	buildingsOf,
	flatOf,
	laidOn,
	looksOf,
	platesOf,
	quaysOf,
} from "./shape";
