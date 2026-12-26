/**
 * The insides of vehicles: from a plan, which is plain data and may be changed by hand, to the shell between floor and
 * ceiling, with its windows, its doors and the walls at its ends. No three.js and no names of stuffs that mean anything
 * here (docs/cabins.md).
 */
export type {
	Band,
	End,
	Hanging,
	Section,
	ShellPlan,
	SideDoor,
	WayIn,
	Windows,
	XY,
} from "./kinds";
export { type NosePlan, noseOf, outlineOf, overNose, type Ring } from "./nose";
export { halfAt, overAt } from "./section";
export { openOn, shellOf } from "./shell";
