/** Squares, streets, steps, quays, parks, rivers with a bridge and ponds to act on: from a few values to where all that is round them stands. Numbers and names alone (docs/grounds.md). */
export type { BoatPut, BridgePut, PlantPut } from "./by-the-water";
export { BUILT, type Land, landOf } from "./land";
export { type Layout, type LayoutName, layouts } from "./layouts";
export {
	type EdgePut,
	type GroundPlan,
	type HousePut,
	planned,
	sidesOf,
	standsAt,
	type ThingPut,
	type TreePut,
} from "./plan";
export { stairsOf, upAt } from "./stairs";
export {
	type Beyond,
	crowns,
	type Floor,
	type Scenery,
	scenery,
} from "./values";
export { type Rim, type Waters, watersOf } from "./waters";
