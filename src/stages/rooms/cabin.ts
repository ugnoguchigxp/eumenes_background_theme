/** The inside of a vehicle that is made from values (../../rooms/cabins), as a stage draws it: any plan, also one written by hand. */
import type { Outside } from "../../algorithms/outside";
import type { StagePlan } from "../../play";
import type { MakeStage } from "../../player/drawn";
import type { Cabin } from "../../rooms/cabins";
import { clouds } from "./clouds";
import { builtDrawn } from "./drawn";

/** `view`: what is past its windows; without it an aeroplane is over the clouds, and a train or a wagon is by a garden. */
export const cabinDrawn = (
	cabin: Cabin,
	stage: StagePlan,
	{ view }: { view?: Outside | undefined } = {},
): MakeStage =>
	builtDrawn(cabin.plan, () => cabin, stage, {
		view,
		lit: true,
		sky: cabin.cabin.vehicle === "plane" ? clouds : undefined,
		furnished: { pieces: [], rugs: [], standing: cabin.footings, tops: [] },
	});
