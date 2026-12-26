/** Where they train: a hall with mats from wall to wall, and nothing on them. */
import type { MakeStage } from "../../src/player/drawn";
import { roomDrawn } from "../../src/stages/rooms/drawn";
import { roomFor } from "../../src/stages/rooms/plan";

const { planned, stage } = roomFor({
	style: "japanese",
	wide: 11,
	deep: 9,
	high: 3.4,
	windows: 4,
	windowWide: 1.7,
	windowHigh: 1.5,
	windowLow: 0.9,
	lamps: 0,
	posts: 1.82,
});
export const createDojo: MakeStage = roomDrawn(planned, stage);
