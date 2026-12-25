/** Where the stage on the small station's platform lies along the line, and how high one stands there. */
import { DECK } from "../../places/railway/parts";
import { BACK, EDGE, TOP } from "../../places/railway/station";

/** Metres along the line to the stage's middle, which is the platform's, and from one of its ends to the other. */
export const MIDDLE = 2440;
export const LONG = 90;

/** Across the line the stage's places count from the line itself: the platform lies between two of them. */
export const groundAt = (x: number, z: number) =>
	z <= EDGE && z >= BACK && Math.abs(x) <= LONG / 2 ? TOP : DECK;
