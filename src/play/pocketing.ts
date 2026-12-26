/** What somebody has about them where nobody sees it: in the breast of what they wear, or in a pocket. */
import type { PropPlan, Size } from "./registered";
import type { Use } from "./script";

export const POCKETS = {
	/** Seconds that it takes to get it out and before them, and to put it away. */
	"take-out": 3,
	"put-away": 2.8,
} as const;
export type Pocketing = keyof typeof POCKETS;
export const pockets = (how: Use): how is Pocketing =>
	Object.hasOwn(POCKETS, how);
/** The part of that at which it goes into their hand, or out of it. */
export const GETS: Readonly<Record<Pocketing, number>> = {
	"take-out": 0.46,
	"put-away": 0.54,
};
/** Metres that it may be long, wide and thick, whichever way it lies. */
const ROOM = [0.3, 0.22, 0.04] as const;
/** Whether it goes into a pocket; nobody has their bread there. */
export function pocketable({
	can,
	uses = [],
	room,
}: Pick<PropPlan, "can" | "uses" | "room">) {
	if (!can.includes("pickUp") || uses.includes("eat")) return false;
	return fitsPocket(room?.({}).size);
}
/** The same of one as large as it was asked for. */
export const fitsPocket = (size: Size | undefined) =>
	!!size &&
	[...size].sort((a, b) => b - a).every((much, i) => much <= ROOM[i]!);
