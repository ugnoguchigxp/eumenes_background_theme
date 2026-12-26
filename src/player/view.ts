/**
 * Where a scene is seen from: as the work has it, unless the viewer has chosen otherwise for it. One view follows
 * another with a cut, so the picture hangs on nothing but the scene and the choice.
 */
import type { Scene, StagePlan, Subject } from "../play";
import { known, own } from "../play/registered";
import type { Seen } from "./drawn";
import { filmed } from "./camera";
import { near, portraitAngle, type Heights } from "./near";

type Shots = Pick<StagePlan, "shots">;
type Whole = Pick<StagePlan, "shots" | "marks" | "opening">;
type Looked = Pick<Scene, "shot" | "of"> &
	Partial<Pick<Scene, "camera" | "people" | "things" | "bodies">>;
export type View = {
	/** The shot the viewer has chosen, if they have. */
	chosen(): string | undefined;
	/** From now on it is seen so, whatever the work asks for, if the stage has a shot of the name: until another scene. */
	choose(shot: string): void;
	/** Tells which scene is seen, by its id: what was chosen for another is left to the work again. */
	enter(scene: string): void;
	/** Leaves it to the work again. */
	giveBack(): void;
	/** The name of the shot that a scene on this stage is seen in. */
	shotOf(scene: Pick<Scene, "shot">, stage: Shots): string;
	/** `heights`: of all who are in the scene; what is made up to be seen from near is so only with them. */
	seen(scene: Looked, stage: Whole, heights?: Heights): Seen;
	/** A portrait composition if the whole subject can be framed from the stage's cameras. */
	portrait(
		scene: Looked,
		stage: Whole,
		heights: Heights,
		aspect: number,
		subjects: (shot: Seen) => Subject | undefined,
	): Seen | undefined;
};

/** The stage with what is alive on it, which nothing is seen through. */
const withBodies = <T extends Whole>(stage: T, { bodies }: Looked): T =>
	bodies ? { ...stage, bodies } : stage;

export function createView(): View {
	let chosen: string | undefined;
	/** The scene that was seen first after the choice. */
	let chosenFor: string | undefined;
	const shotOf: View["shotOf"] = ({ shot }, { shots }) =>
		chosen !== undefined && own(shots, chosen) ? chosen : shot;
	return {
		chosen: () => chosen,
		choose(shot) {
			[chosen, chosenFor] = [shot, undefined];
		},
		enter(scene) {
			chosenFor ??= scene;
			if (chosenFor !== scene) chosen = undefined;
		},
		giveBack() {
			chosen = undefined;
		},
		shotOf,
		seen(scene, whole, heights) {
			const stage = withBodies(whole, scene);
			let shot = shotOf(scene, stage);
			const taken = shot !== chosen && heights && filmed(scene, stage, heights);
			if (taken) return taken;
			if (scene.of && shot !== chosen) {
				const close = heights && near(scene.of, stage, heights);
				if (close) return close;
				// (No shot has all of it: then it is all of the stage that is to be seen.)
				shot = stage.opening;
			}
			const { eye, to, fov } = known(stage.shots, shot, "shot");
			return { eye, to, fov };
		},
		portrait(scene, whole, heights, aspect, subjects) {
			const stage = withBodies(whole, scene);
			const shot = shotOf(scene, stage);
			const taken = shot !== chosen && filmed(scene, stage, heights, aspect);
			if (taken) return taken;
			if (scene.of && shot !== chosen)
				return near(scene.of, stage, heights, aspect);
			const authored = known(stage.shots, shot, "shot");
			const angle = portraitAngle(authored.fov, aspect);
			if (angle !== undefined) return { ...authored, fov: angle };
			const of = shot === "above" ? undefined : subjects(authored);
			if (of)
				return near(
					of,
					{ ...stage, shots: { [shot]: authored } },
					heights,
					aspect,
				);
		},
	};
}
