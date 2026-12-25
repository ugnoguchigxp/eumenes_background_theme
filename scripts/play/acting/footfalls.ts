/** When somebody's feet come down on a way, and where: the same plan that they walk by, without anybody drawn. */
import type { Mood, Step } from "../../../src/play";
import { builtOf } from "./built";
import { gaits } from "./gaits";
import { castOf } from "./index";
import { dresser, type Model } from "./people";
import { planned } from "./steps";

export function footfallsOf(model: Model) {
	const { rig, dress } = dresser(model);
	return (asked: Readonly<Record<string, unknown>>) => {
		const built = builtOf(rig, dress(castOf(asked)));
		return (
			way: readonly Step[],
			groundAt: (x: number, z: number) => number,
			mood: Mood = "calm",
		) => {
			const { falls, when } = planned(way, built, groundAt, gaits[mood]);
			// (Where they stand to begin with, nothing comes down.)
			return [...falls.left, ...falls.right]
				.filter(({ lands }) => lands > 0)
				.map(({ lands, print: { ankle } }) => ({
					second: when(lands),
					at: [ankle.x, ankle.z] as const,
				}))
				.toSorted((a, b) => a.second - b.second);
		};
	};
}
