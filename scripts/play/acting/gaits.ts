/** How somebody walks as they feel, runs, or goes bent low. */
import type { Mood, PersonNow } from "../../../src/play";

export type Gait = {
	/** So many times as often they step to come as far. */
	steps: number;
	/** How far their arms swing, 1 as they do else. */
	arms: number;
	/** Degrees that their breast is bent forward, and that they look down. */
	fore: number;
	down: number;
	/** They run as soon as they are fast enough for it: both feet leave the ground between two steps. */
	runs?: true;
	/** How low they go: their knees and their back stay bent by so much of what it takes to get to the ground. */
	low?: { knees: number; back: number };
};
const calm: Gait = { steps: 1, arms: 1, fore: 0, down: 0 };
const glad: Gait = { steps: 1, arms: 1.2, fore: -2, down: -3 };
const angry: Gait = { steps: 1, arms: 1.35, fore: 5, down: 4 };
/** Whoever is troubled or sad goes with short steps and looks at the ground; whoever is angry swings their arms. */
const gaits: Readonly<Record<Mood, Gait>> = {
	calm,
	glad,
	laughing: glad,
	smitten: glad,
	surprised: calm,
	smirk: calm,
	angry,
	blazing: angry,
	troubled: { steps: 1.24, arms: 0.5, fore: 7, down: 15 },
	sad: { steps: 1.3, arms: 0.4, fore: 9, down: 19 },
	relieved: calm,
};
/** How they go: whoever runs or keeps low has no way about them but that. */
export function gaitOf({
	mood,
	how,
}: Pick<NonNullable<PersonNow["walk"]>, "mood" | "how">): Gait {
	if (how === "run") return { ...calm, fore: 5, runs: true };
	if (how === "crouch")
		return {
			...calm,
			steps: 1.15,
			arms: 0.4,
			low: { knees: 0.42, back: 0.52 },
		};
	return gaits[mood];
}
