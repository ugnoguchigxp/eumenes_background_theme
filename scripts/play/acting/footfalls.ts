/** When somebody's feet come down on a way, where, and how they are turned: the same plan that they walk by, without anybody drawn. */
import type { Mood, PersonNow, Step } from "../../../src/play";
import { builtOf } from "./built";
import { gaitOf } from "./gaits";
import { castOf } from "./index";
import { dresser, type Model, sides } from "./people";
import { planned } from "./steps";
import { Z } from "./turns";

export function footfallsOf(model: Model) {
	const { rig, dress } = dresser(model);
	return (asked: Readonly<Record<string, unknown>>) => {
		const built = builtOf(rig, dress(castOf(asked)));
		return (
			way: readonly Step[],
			groundAt: (x: number, z: number) => number,
			mood: Mood = "calm",
			how?: NonNullable<PersonNow["walk"]>["how"],
		) => {
			const { falls, when } = planned(
				way,
				built,
				groundAt,
				gaitOf({ mood, how }),
			);
			return sides
				.flatMap(({ side }) => {
					const { back, tip } = built.feet[side];
					return falls[side].map(({ lands, print: { ankle, turn } }) => {
						const toes = Z.clone().applyQuaternion(turn);
						const from = ankle.clone().addScaledVector(toes, (back + tip) / 2);
						return {
							// (Where they stand to begin with, nothing comes down.)
							...(lands <= 0 && { stood: true as const }),
							second: lands <= 0 ? way[0]!.when : when(lands),
							at: [from.x, from.z] as const,
							turn: Math.atan2(toes.x, toes.z),
							left: side === "left",
						};
					});
				})
				.toSorted((a, b) => a.second - b.second);
		};
	};
}
