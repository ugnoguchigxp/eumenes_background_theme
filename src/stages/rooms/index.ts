/** The room that a work asks for (./plan.ts), drawn, with what people act at in it. */
import type { MakeStage } from "../../player/drawn";
import { roomDrawn } from "./drawn";
import { furnish } from "./furnish";
import { roomFor } from "./plan";

export const createRoom: MakeStage = (renderer, asked) => {
	const { planned, stage, placed } = roomFor(asked.values);
	return roomDrawn(
		planned,
		stage,
		furnish(planned, placed),
		// (Candles go by the hour.)
		!!stage.fixtures?.light,
	)(renderer, asked);
};
