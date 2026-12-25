/** The foot of a waterfall in the mountains, as the walk comes by it (../../places/nature); its plan is ./plan.ts. */
import { treeStock } from "../../parts/trees/stock";
import { createNatureScene } from "../../places/nature/scene";
import { cutOut } from "../cut";
import { ALONG, groundAt, land, MIDDLE, waterAt } from "./ground";
import { waterfallBasin } from "./plan";

export const createWaterfallBasin = cutOut({
	name: "waterfall-basin",
	plan: waterfallBasin,
	// (The far mountains are not raised: but a sliver of them is to be seen between the trees.)
	async load(renderer) {
		return createNatureScene(renderer, land, await treeStock());
	},
	at: MIDDLE,
	along: ALONG,
	groundAt,
	waterAt,
	beyond: 1,
	// (Of an evening the last sun falls on the fall's lip, and none on who stands at its foot.)
	light: {
		sunset: -70,
		day: 1.3,
		least: [1.34, 1.3],
		night: { sky: 1.7, moon: 1 },
	},
	floor: [0.36, 0.37, 0.28],
});
