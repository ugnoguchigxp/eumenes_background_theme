/** The room that a work asks for (./plan.ts), drawn, with what people act at in it. */
import type { MakeStage } from "../../player/drawn";
import { chosenOutside, outsideValues } from "../../algorithms/outside";
import { mended } from "../../algorithms/values";
import { roomDrawn } from "./drawn";
import { furnish } from "./furnish";
import { rugValues } from "./floors";
import { roomFor } from "./plan";

export const createRoom: MakeStage = (renderer, asked) => {
	const { planned, stage, placed } = roomFor(asked.values);
	return roomDrawn(planned, stage, {
		furnished: furnish(planned, placed, mended(rugValues, asked.values ?? {})),
		view: chosenOutside(mended(outsideValues, asked.values ?? {})),
		// (Candles go by the hour.)
		toggled: !!stage.fixtures?.light,
	})(renderer, asked);
};
