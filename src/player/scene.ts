/** Has the people and the things of one scene stand where they are at a second, on the stage that it is played on. */
import { type Matrix4, type Object3D, Vector3 } from "three";
import {
	sceneAt,
	TURNS,
	type Scene,
	type StagePlan,
	type Timetable,
} from "../play";
import type { PersonDrawn, PropDrawn, StageDrawn, Standing } from "./drawn";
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
	/** How all who are to be seen stand in the scene that has been set last, for the light of the stage. */
	standing(scene: Scene): Standing[];
};
const place = new Vector3();
/** It is on its way down a little before there is more in the cup, and until a little after. */
const runs = (part: number) =>
	part > TURNS.pour[0] - 0.02 && part < TURNS.pour[1] + 0.01;

export function setting({
	table,
	plan,
	stage,
	people,
	things,
}: Playing): Setting {
	const placesAt = placing(plan, stage, people, things);
	const cast = [...people.keys()];
	/** Has what is being poured run into the other thing, and nothing out of all else that one can pour from. */
	function pouring(scene: Scene, where: ReadonlyMap<string, Matrix4>) {
		const running = new Map(
			[...scene.people.values()].flatMap(({ use }) =>
				use?.how === "pour" && runs(use.since / use.long)
					? [[use.what, use.on!] as const]
					: [],
			),
		);
		for (const [id, { pours }] of things) {
			const into = running.get(id);
			const fills = into === undefined ? undefined : things.get(into)!.fills;
			if (!pours) continue;
			if (!fills) pours();
			else {
				const { much = 0 } = scene.things.get(into!)!;
				place.set(0, fills.top(much), 0).applyMatrix4(where.get(into!)!);
				place.applyMatrix4(where.get(id)!.clone().invert());
				pours([place.x, place.y, place.z], fills.colour);
			}
		}
	}
	return {
		objects: [...people.values(), ...things.values()].map(
			({ object }) => object,
		),
		set(second) {
			const scene = sceneAt(table, second);
			const { around, where } = placesAt(scene, second);
			for (const [id, { opens, turns }] of things) {
				const { open = 0, much = 0, ...it } = scene.things.get(id)!;
				opens?.set(open, "flat" in it);
				turns?.(much);
			}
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
			pouring(scene, where);
			return scene;
		},
		standing: (scene) => [
			...[...people.values()].map((one) => ({
				object: one.object,
				bulks: one.bulks(),
				head: one.head(),
			})),
			...[...things]
				.filter(([, { object }]) => object.visible)
				.map(([id, { object, bulks }]) => {
					const on = (at: readonly [number, number, number]) =>
						place
							.set(...at)
							.applyMatrix4(object.matrix)
							.toArray();
					return {
						object,
						bulks: bulks(scene.things.get(id)!.open ?? 0).map((bulk) => ({
							...bulk,
							from: on(bulk.from),
							to: on(bulk.to),
						})),
					};
				}),
		],
	};
}
