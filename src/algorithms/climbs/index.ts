/** What takes one up and down: stairs, slopes, escalators and lifts. They know nothing of where they stand, and what moves goes by the second alone (docs/stations.md). */
export {
	escalator,
	type EscalatorAsked,
	escalatorValues,
	LEVEL,
	PLATE,
} from "./escalator";
export { HANDS } from "./guard";
export type { Climb, Moving } from "./kind";
export { lift, type LiftAsked, liftAt, liftValues } from "./lift";
export { ramp, type RampAsked, rampValues } from "./ramp";
export {
	BROAD,
	stairs,
	type StairsAsked,
	stairsValues,
	treadsOf,
} from "./stairs";
