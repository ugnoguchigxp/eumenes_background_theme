/** Stances that both of them have, as somebody has them whose left side is ahead. */
import type { Hand, Moves } from "../../film/fighting/body";

const FIST = 3.4;
/** Fists before the chin: that of the arm ahead is further out. */
export const lead: Hand = {
	at: [-0.3, 0.12, 0.74],
	into: [-0.9, -0.1, -0.35],
	along: [-0.25, 0.85, 0.5],
	aside: 26,
	low: 1.3,
	curl: FIST,
	push: 4,
};
export const rear: Hand = {
	at: [-0.42, 0.1, 0.5],
	into: [-0.85, -0.1, -0.5],
	along: [-0.35, 0.9, 0.25],
	aside: 34,
	low: 1.5,
	curl: FIST,
};
/** Ready to go for the other, the hips so far along the line. */
export const guard = (ahead: number, left = 0): Moves => ({
	hips: [ahead, left, 0.075],
	turn: [-36, 5, 0],
	chest: [4, 11, 0],
	head: [0, 7, 0, 1],
	left: { at: [ahead + 0.25, left + 0.09], yaw: -14, heel: 5 },
	right: { at: [ahead - 0.19, left - 0.15], yaw: -46, heel: 22 },
	leftHand: lead,
	rightHand: rear,
	face: { angry: 0.75 },
	bobs: 1,
	lies: 0,
});
