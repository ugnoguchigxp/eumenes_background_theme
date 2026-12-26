/** Where the stage in the bamboo lies along a way through the garden, and how high one stands there. */
import { bankHigh } from "../../parts/garden/grounds";
import {
	type District,
	plan as garden,
	spansOf,
} from "../../parts/garden/tour";
import { createPlot, type Lot } from "../../places/town/street";

/** Along the way: a gate's path, the grove, and the next gate's path. */
const [BEFORE, GROVE] = [48, 60];
export const lots: readonly Lot<District>[] = [
	{ district: "gate", open: 1, set: 0, long: BEFORE },
	{ district: "bamboo", open: 1, set: 0, long: GROVE },
	{ district: "gate", open: 1, set: 1, long: 48 },
];
export const MIDDLE = BEFORE + GROVE / 2;

/** How high one stands: the path is level, and so is most of the grove beside it. */
export const groundAt = (() => {
	const [, grove] = spansOf(createPlot(garden, 1, lots), 0, BEFORE + 1);
	return (x: number, z: number) => bankHigh(grove!, MIDDLE + x, z);
})();
