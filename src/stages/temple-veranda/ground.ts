/** Where the veranda lies along a way through the garden, and how high one stands there. */
import { looks } from "../../parts/garden/compose";
import { veranda } from "../../parts/garden/kinds";
import { COURT, type District } from "../../parts/garden/tour";
import type { Lot } from "../../places/town/street";

/** Raked sand that ends at green ground with great stones along its edge, and the wood behind it. */
const LAWN = looks.findIndex(
	({ theme, fence, bed }) =>
		theme === "lawn" && fence === "open" && bed === "rows",
);
/** Along the way: a path to the hall, its court, and the path on from there. The hall looks south, as they do. */
const BEFORE = 48;
export const lots: readonly Lot<District>[] = [
	{ district: "gate", open: 1, set: 0, long: BEFORE },
	{ district: "court", open: 1, set: LAWN, long: COURT },
	{ district: "gate", open: 1, set: 1, long: 48 },
];
/** The stage's middle is the middle of the court, and of the veranda's floor. */
export const MIDDLE = BEFORE + COURT / 2;

/** How high one stands: on the boards, or down in the garden. */
export const groundAt = (_x: number, z: number) =>
	Math.abs(z) <= veranda.wide / 2 ? 0 : -veranda.up;
