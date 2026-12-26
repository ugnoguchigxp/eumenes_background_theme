/** Where the stage lies in the mountains, by a way along the top of one, and how high one stands there. */
import { createLand } from "../../places/nature/land";
import { createRoute } from "../../places/nature/route";
import { groundOn } from "../on-land";

/** The same land in every work. */
const SEED = 5;
/** Metres along the way of a wood, and of the ridge after it. */
const [BEFORE, RIDGE] = [90, 110];
const about = {
	view: "mountain",
	side: -1,
	country: { main: "cedars", other: "beeches" },
} as const;
export const route = createRoute(
	SEED,
	[
		{ ...about, scene: "woods", dress: "cedars", form: "hollow", long: BEFORE },
		{ ...about, scene: "ridge", dress: "pines", long: RIDGE },
	],
	undefined,
	true,
);
/** Metres along the way to the middle of the stage, in the bow between two bends; and where in the land that is. */
export const ALONG = BEFORE + 46;
const { x: MIDDLE_X, z: MIDDLE_Z } = route.at(ALONG);
export const MIDDLE = [MIDDLE_X, MIDDLE_Z] as const;
/** By the way nothing grows that one would run into, on the side that it is looked at from. */
export const land = createLand(route, {
	x: MIDDLE_X,
	z: MIDDLE_Z + 2.4,
	round: 3.2,
	long: 20,
});
/** Metres from the way within which it is asked for: far more than its half. */
const WITHIN = 4;
/** How high one stands: on the path, which goes up and down a little, or on the ground beside it. */
export const groundAt = groundOn(land, MIDDLE, (x, z) => {
	const near = route.near(x + MIDDLE_X, z + MIDDLE_Z, WITHIN);
	return { away: near?.away ?? Infinity, high: near?.y ?? 0 };
});
