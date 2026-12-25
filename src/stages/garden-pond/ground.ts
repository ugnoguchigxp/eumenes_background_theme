/** Where the pond's stage lies along a way through the garden, and how high one stands there. */
import { bankHigh } from "../../parts/garden/grounds";
import { bridge } from "../../parts/garden/pond";
import {
	type District,
	PATH,
	plan as garden,
	POND,
	spansOf,
} from "../../parts/garden/tour";
import { createPlot, type Lot } from "../../places/town/street";

/** Along the way: a gate's path, the pond, and the next gate's path. */
const BEFORE = 48;
export const lots: readonly Lot<District>[] = [
	{ district: "gate", open: 1, set: 0, long: BEFORE },
	{ district: "pond", open: 1, set: 0, long: POND },
	{ district: "gate", open: 1, set: 1, long: 48 },
];
/** The stage's middle is where the bridge comes down on the nearer bank. */
export const MIDDLE = BEFORE + Math.round(bridge[0]) + 1;
/** Half as wide as its slabs lie. */
const HALF = 0.94;

/** How high one stands: the path and the bridge are level, and what lies beside them goes down to the water. */
export const groundAt = (() => {
	const [, pond] = spansOf(createPlot(garden, 1, lots), 0, BEFORE + 1);
	return (x: number, z: number) => {
		const s = MIDDLE + x;
		const l = s - BEFORE;
		const out = Math.abs(z);
		if (out <= PATH || (out <= HALF && l > bridge[0] && l < bridge[1]))
			return 0;
		return bankHigh(pond!, s, z);
	};
})();
