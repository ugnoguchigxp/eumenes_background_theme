import {
	defaultSceneryChoice,
	type SceneryChoice,
} from "../../parts/climate/choice";
import { landscapes } from "../../places/railway/route";

/** What the train passes through: any landscape in turn, or one kind all the way. */
export const trainLandscapes = ["auto", ...landscapes] as const;
export type TrainLandscape = (typeof trainLandscapes)[number];
/** What the passenger chose for the window: the time, season and weather, and the landscape. */
export type TrainChoice = SceneryChoice & {
	landscape: TrainLandscape;
};
export const defaultTrainChoice: TrainChoice = {
	...defaultSceneryChoice,
	landscape: "auto",
};
