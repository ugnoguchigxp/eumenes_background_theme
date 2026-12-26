/** Where the stage in the street of shops lies along the road through the town, and how high one stands there. */
import type { District } from "../../parts/steamtown/kinds";
import type { Lot } from "../../places/town/street";

/** Along the road: gates over it, the shops, and gates again. */
const [BEFORE, SHOPS] = [84, 90];
export const lots: readonly Lot<District>[] = [
	{ district: "portes", open: 1, set: 1, long: BEFORE },
	{ district: "galerie", open: 1, set: 0, long: SHOPS },
	{ district: "portes", open: 1, set: 2, long: 84 },
];
export const MIDDLE = BEFORE + SHOPS / 2;

/** The slabs lie level from wall to wall. */
export const groundAt = (_x: number, _z: number) => 0;
