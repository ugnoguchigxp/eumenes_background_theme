/** How somebody walks as they feel. */
import type { Mood } from "../../../src/play";

export type Gait = {
	/** So many times as often they step to come as far. */
	steps: number;
	/** How far their arms swing, 1 as they do else. */
	arms: number;
	/** Degrees that their breast is bent forward, and that they look down. */
	fore: number;
	down: number;
};
const calm: Gait = { steps: 1, arms: 1, fore: 0, down: 0 };
const glad: Gait = { steps: 1, arms: 1.2, fore: -2, down: -3 };
const angry: Gait = { steps: 1, arms: 1.35, fore: 5, down: 4 };
/** Whoever is troubled goes with short steps and looks at the ground; whoever is angry swings their arms. */
export const gaits: Readonly<Record<Mood, Gait>> = {
	calm,
	glad,
	laughing: glad,
	surprised: calm,
	smirk: calm,
	angry,
	blazing: angry,
	troubled: { steps: 1.24, arms: 0.5, fore: 7, down: 15 },
};
