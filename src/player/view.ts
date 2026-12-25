/**
 * Where a scene is seen from: as the work has it, unless the viewer has chosen otherwise. One view follows another
 * with a cut, so the picture hangs on nothing but the scene and the choice.
 */
import type { Scene, StagePlan } from "../play";
import { known, own } from "../play/registered";
import type { Seen } from "./drawn";

type Shots = Pick<StagePlan, "shots">;
export type View = {
	/** The shot the viewer has chosen, if they have. */
	chosen(): string | undefined;
	/** From now on it is seen so, whatever the work asks for, on every stage that has a shot of the name. */
	choose(shot: string): void;
	/** Leaves it to the work again. */
	giveBack(): void;
	/** The name of the shot that a scene on this stage is seen in. */
	shotOf(scene: Pick<Scene, "shot">, stage: Shots): string;
	seen(scene: Pick<Scene, "shot">, stage: Shots): Seen;
};

export function createView(): View {
	let chosen: string | undefined;
	const shotOf: View["shotOf"] = ({ shot }, { shots }) =>
		chosen !== undefined && own(shots, chosen) ? chosen : shot;
	return {
		chosen: () => chosen,
		choose(shot) {
			chosen = shot;
		},
		giveBack() {
			chosen = undefined;
		},
		shotOf,
		seen(scene, stage) {
			const { eye, to, fov } = known(stage.shots, shotOf(scene, stage), "shot");
			return { eye, to, fov };
		},
	};
}
