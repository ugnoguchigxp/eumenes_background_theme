/** The path along the top of a mountain, as the walk goes there (../../places/nature); its plan is ./plan.ts. */
import { treeStock } from "../../parts/trees/stock";
import { createNatureScene } from "../../places/nature/scene";
import { cutOut } from "../cut";
import { ALONG, groundAt, land, MIDDLE } from "./ground";
import { mountainTrail } from "./plan";

export const createMountainTrail = cutOut({
	name: "mountain-trail",
	plan: mountainTrail,
	async load(renderer) {
		return createNatureScene(renderer, land, await treeStock());
	},
	at: MIDDLE,
	along: ALONG,
	groundAt,
	waterAt: () => -Infinity,
	beyond: 1,
	light: { sunset: 45, least: [1.3, 1.45], night: { sky: 1.7, moon: 1 } },
	floor: [0.42, 0.36, 0.26],
});
