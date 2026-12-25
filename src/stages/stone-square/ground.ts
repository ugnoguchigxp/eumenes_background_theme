/** Where the stage on the square of the old town of stone lies along its street, and how high one stands there. */
import type { District } from "../../parts/steamtown/kinds";
import type { Lot } from "../../places/town/street";

/** Along the street: gates over it, the square with its tower and its glasshouse, and gates again. */
const BEFORE = 96;
export const lots: readonly Lot<District>[] = [
	{ district: "portes", open: 1, set: 1, long: BEFORE },
	{ district: "place", open: 1, set: 0, long: 84 },
	{ district: "portes", open: 1, set: 0, long: 84 },
];
/** The stage's middle: half way between two street lamps, before the open part of the square. */
export const MIDDLE = BEFORE + 39;

/** The cobbles and the slabs lie level. */
export const groundAt = (_x: number, _z: number) => 0;
