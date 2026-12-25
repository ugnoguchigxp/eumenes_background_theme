/** Has the people and the things of one scene stand where they are at a second, on the stage that it is played on. */
import type { Object3D } from "three";
import { sceneAt, type Scene, type StagePlan, type Timetable } from "../play";
import type { PersonDrawn, PropDrawn, StageDrawn } from "./drawn";
import { placing } from "./places";

export type Playing = {
	table: Timetable;
	plan: StagePlan;
	stage: Pick<StageDrawn, "groundAt" | "waterAt">;
	/** All who are in the scene, by their ids. */
	people: ReadonlyMap<string, PersonDrawn>;
	things: ReadonlyMap<string, PropDrawn>;
};
export type Setting = {
	/** All that has to be on the stage for it, and nothing else may. */
	objects: Object3D[];
	/** Sets them to a second of the work, and says what the scene is then. Whatever was set before changes nothing about it. */
	set(second: number): Scene;
};

export function setting({
	table,
	plan,
	stage,
	people,
	things,
}: Playing): Setting {
	const placesAt = placing(plan, stage, people, things);
	const cast = [...people.keys()];
	return {
		objects: [...people.values(), ...things.values()].map(
			({ object }) => object,
		),
		set(second) {
			const scene = sceneAt(table, second);
			const { around, where } = placesAt(scene, second);
			for (const [id, { opens }] of things)
				opens?.set(scene.things.get(id)!.open ?? 0);
			const held = [...scene.things].flatMap(([id, { by }]) =>
				by === undefined ? [] : [[id, by] as const],
			);
			const stand = (id: string) =>
				people.get(id)!.stand(scene.people.get(id)!, second, around);
			const hold = () => {
				for (const [id, by] of held) people.get(by)!.hands(where.get(id)!);
			};
			for (const id of cast) stand(id);
			hold();
			// Where a thing in somebody's hands is, is known only once they stand: whoever looks at one looks again.
			const looking = cast.filter((id) => {
				const looks = scene.people.get(id)!.looks;
				return held.some(([it]) => it === looks?.at || it === looks?.before);
			});
			for (const id of looking) stand(id);
			if (looking.length) hold();
			for (const [id, { object }] of things) {
				const at = where.get(id);
				object.visible = at !== undefined;
				if (!at) continue;
				object.matrix.copy(at);
				object.matrixWorldNeedsUpdate = true;
			}
			return scene;
		},
	};
}
