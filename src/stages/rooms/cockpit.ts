/** The cockpit that a work asks for (./cockpit-plan.ts), drawn. */
import type { MakeStage } from "../../player/drawn";
import { clouds } from "./clouds";
import { builtDrawn } from "./drawn";
import { cockpitFor } from "./cockpit-plan";

export const createCockpit: MakeStage = (renderer, asked) => {
	const { built, stage } = cockpitFor(asked.values);
	const { plan, footings, tops } = built;
	return builtDrawn(plan, () => built, stage, {
		lit: true,
		sky: clouds,
		furnished: {
			pieces: [],
			rugs: [],
			standing: footings,
			tops: tops.map(([low, high]) => ({
				high: high[1],
				left: low[0],
				right: high[0],
				back: low[2],
				front: high[2],
			})),
		},
	})(renderer, asked);
};
