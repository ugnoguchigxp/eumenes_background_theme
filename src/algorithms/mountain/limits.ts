import { both, positive, seeded, within } from "../limits";
import type { MountainKind } from "./kinds";
import { summits } from "./summits";

/** How far a mountain's values may go: beyond, it comes out nothing like what was asked for. */
type Range = readonly [number, number];

/**
 * Of the highest point, as a share of the side of the square. A cone's top is opened by lengths of its own:
 * lower than here and that goes below the foot, higher and its slopes hold less than half of it.
 */
const peaks = {
	uplift: [0.01, 0.5],
	neck: [0.01, 0.5],
	cone: [0.01, 0.26],
	crater: [0.04, 0.26],
	breached: [0.12, 0.24],
	caldera: [0.08, 0.22],
} as const satisfies Record<string, Range>;
/** Of the other lengths, as a share of the highest point. */
const lengths = {
	bed: [0.005, 0.5],
	ice: [0, 0.1],
	step: [0, 0.3],
	cap: [0, 1],
} as const satisfies Partial<Record<keyof MountainKind, Range>>;
/** Of what is no length. (`rest` is in degrees.) */
const plain = {
	long: [1, 4],
	single: [0, 1],
	beds: [0, 30],
	round: [0, 1],
	sharp: [0.3, 3],
	worn: [0, 5],
} as const satisfies Partial<Record<keyof MountainKind, Range>>;
const rest: Range = [14, 76];
const builds = ["uplift", "cone", "neck"] as const;
/** Cells a side: on fewer a mountain does not come to its height. */
export const grids = [128, 256, 512, 1024] as const;

const each = <Key extends string>(table: Record<Key, Range>) =>
	Object.entries(table) as [Key, Range][];

/** Stops what no sound mountain would come of. */
export function check(
	kind: MountainKind,
	seed: number,
	metres: number,
	cells: number,
) {
	positive("metres", metres);
	seeded(seed);
	if (!grids.some((grid) => grid === cells))
		throw new RangeError(`cells is one of ${grids.join(", ")}, not ${cells}`);
	const { built, top } = kind;
	if (!builds.includes(built))
		throw new RangeError(`built is one of ${builds.join(", ")}, not ${built}`);
	if (top != null) {
		if (!Object.hasOwn(summits, top))
			throw new RangeError(
				`top is one of ${Object.keys(summits).join(", ")}, not ${top}`,
			);
		// (What is opened there is a cone's, by lengths of its own.)
		if (built !== "cone")
			throw new RangeError(`top is only for a cone, not for built ${built}`);
	}
	const [low, high] = peaks[built === "cone" ? (top ?? built) : built];
	within("peak", kind.peak, low * metres, high * metres);
	// (All else about a neck is its own.)
	if (built === "neck") return;
	for (const [name, [low, high]] of each(lengths))
		within(name, kind[name], low * kind.peak, high * kind.peak);
	const { worn = 1 } = kind;
	for (const [name, [low, high]] of each(plain))
		within(name, { ...kind, worn }[name], low, high);
	both("rest", kind.rest, ...rest);
}

/**
 * Stops land that is dug below its own foot. It is what values
 * within their ranges may still come to together: slopes too weak to hold a cone as high as its crater is deep.
 */
export function checkMade(height: Float32Array) {
	if (!height.every((y) => y >= 0))
		throw new RangeError(
			"the top is opened to below the foot: too low a mountain for it (a higher peak, steeper rest or smaller long helps)",
		);
}
