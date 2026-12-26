/** The way along the top of a mountain between pines: it bends a little as it goes, and the valley lies behind it. */
import { longWay } from "../long-way";

/** Where its middle lies, every two metres along x from -20 on: as the land has it (./ground.ts). */
const [FROM, STEP] = [-20, 2];
const MIDDLES = [
	3.14, 2.61, 2.09, 1.59, 1.14, 0.75, 0.43, 0.19, 0.03, -0.03, 0, 0.12, 0.34,
	0.63, 1, 1.43, 1.92, 2.43, 2.96, 3.49, 3.99,
] as const;
export function bends(x: number) {
	const on = Math.min(MIDDLES.length - 1.001, Math.max(0, (x - FROM) / STEP));
	const i = Math.floor(on);
	return MIDDLES[i]! + (MIDDLES[i + 1]! - MIDDLES[i]!) * (on - i);
}

export const mountainTrail = longWay({
	version: 1,
	means:
		"A path of bare earth along the top of a mountain, between pines, with a rope on posts and a valley beyond it: twenty-four metres to walk",
	called: "trail",
	way: "the mountain path",
	side: 1,
	row: 0.5,
	lane: -0.35,
	out: 2.6,
	over: 8,
	bends,
});
