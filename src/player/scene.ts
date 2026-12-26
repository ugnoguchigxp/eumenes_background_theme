/** Has the people and the things of one scene stand where they are at a second, on the stage that it is played on. */
import { type Matrix4, type Object3D, Vector3 } from "three";
import {
	sceneAt,
	TURNS,
	type Scene,
	type StagePlan,
	type Timetable,
} from "../play";
import type { Shine } from "../parts/shine";
import type { StageCue } from "../parts/stage-light";
import type {
	MakeSpell,
	PersonDrawn,
	PropDrawn,
	Seen,
	StageDrawn,
	Standing,
} from "./drawn";
import { createLightingRig } from "./lighting";
import { placing } from "./places";
import { castOn, shining } from "./spells";

export type Playing = {
	table: Timetable;
	plan: StagePlan;
	stage: Pick<StageDrawn, "groundAt" | "waterAt" | "bedAt">;
	/** All who are in the scene, by their ids. */
	people: ReadonlyMap<string, PersonDrawn>;
	things: ReadonlyMap<string, PropDrawn>;
	/** Who makes the spells, by what they are called. */
	spells?: Readonly<Record<string, MakeSpell>> | undefined;
};
export type Setting = {
	/** All that has to be on the stage for it, and nothing else may. */
	objects: Object3D[];
	/** The same of what is in the air. */
	air: Object3D[];
	/** Sets them to a second of the work, and says what the scene is then. Whatever was set before changes nothing about it. */
	set(second: number): Scene;
	/** How all who are to be seen stand in the scene that has been set last, for the light of the stage. */
	standing(scene: Scene): Standing[];
	/** The light that is there for a moment. */
	shines(second: number): Shine[];
	/** Dramatic lighting state and air meshes updated for the current camera and second. */
	lighting(
		scene: Scene,
		seen: Seen,
		aspect: number,
		second: number,
	): StageCue | undefined;
	/** Lets go of what was made for this scene alone. */
	dispose(): void;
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
	spells: makers,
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
	/** Has all stand as they do at a second, and knows then where that is. */
	function stood(second: number) {
		const scene = sceneAt(table, second);
		const { around, where } = placesAt(scene, second);
		for (const [id, { opens, turns, steers, draws }] of things) {
			const {
				open = 0,
				much = 0,
				steered,
				drawn,
				...it
			} = scene.things.get(id)!;
			steers?.set(steered?.near ?? 0, steered?.turned ?? 0);
			draws?.set(much, drawn);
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
		// (Whoever is being dressed stands first: the hands of the other go to where they are.)
		const by = (id: string) => scene.people.get(id)!.dressed?.by;
		const order = [
			...cast.filter((id) => by(id) !== undefined),
			...cast.filter((id) => by(id) === undefined),
		];
		for (const id of order) stand(id);
		hold();
		// Where a thing in somebody's hands is, is known only once they stand: whoever looks at one looks again.
		const looking = new Set(
			order.filter((id) => {
				const looks = scene.people.get(id)!.looks;
				return held.some(([it]) => it === looks?.at || it === looks?.before);
			}),
		);
		for (const id of looking) {
			const dresser = by(id);
			if (dresser !== undefined) looking.add(dresser);
			stand(id);
		}
		if (looking.size) hold();
		for (const [id, { object }] of people)
			object.visible = !scene.people.get(id)!.gone;
		for (const [id, { object }] of things) {
			const at = where.get(id);
			object.visible = at !== undefined;
			if (!at) continue;
			object.matrix.copy(at);
			object.matrixWorldNeedsUpdate = true;
		}
		pouring(scene, where);
		return { scene, around };
	}
	const { groundAt } = stage;
	const spells = new Map(
		table.casts.map((cast) => {
			const { who, leaves, lands = leaves, into } = cast;
			const own = castOn(cast, makers, {
				time: table.time,
				groundAt,
				eyes: (who) => people.get(who)?.eyes,
				...(who !== undefined && {
					caster: sceneAt(table, leaves).people.get(who)!,
				}),
				seen: (name) => stood(lands).around.seen(name),
				made: (name) => stood(into!.from).around.seen(name),
			});
			return [cast, own] as const;
		}),
	);
	const drawn = [...spells.values()];
	const indoor = plan.narrow === true;
	const rig = createLightingRig(indoor);
	const locate = (id: string) => {
		const person = people.get(id);
		if (person?.object.visible) {
			const head = person.head();
			const { x, y, z } = person.object.position;
			return { foot: [x, y, z] as const, head: head.at };
		}
		const thing = things.get(id);
		if (thing?.object.visible) {
			place.setFromMatrixPosition(thing.object.matrix);
			return {
				foot: [place.x, place.y, place.z] as const,
				head: [place.x, place.y + 0.5, place.z] as const,
			};
		}
		const mark = plan.marks[id];
		if (mark) {
			const [mx, mz] = mark.at;
			const my = groundAt(mx, mz);
			return {
				foot: [mx, my, mz] as const,
				head: [mx, my + 1.35, mz] as const,
			};
		}
		return undefined;
	};
	return {
		objects: [
			...[...people.values(), ...things.values()].map(({ object }) => object),
			// (Most have nothing solid; it would count as somebody for whom the sun's shadows are drawn.)
			...drawn.flatMap(({ solid }) => (solid.children.length ? [solid] : [])),
		],
		air: [...drawn.map(({ object }) => object), rig.object],
		set(second) {
			for (const [{ from }, own] of spells) own.set(second - from);
			return stood(second).scene;
		},
		shines: (second) => shining(spells, second),
		lighting: (scene, seen, aspect, second) =>
			rig.update(scene.light, seen, aspect, second, locate),
		dispose() {
			for (const own of drawn) own.dispose();
			rig.dispose();
		},
		standing: (scene) => [
			...[...people.values()]
				.filter(({ object }) => object.visible)
				.map((one) => ({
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
					// (What a giant holds is as many times as large.)
					const times = object.matrix.getMaxScaleOnAxis();
					return {
						object,
						bulks: bulks(scene.things.get(id)!.open ?? 0).map((bulk) => ({
							...bulk,
							from: on(bulk.from),
							to: on(bulk.to),
							round: bulk.round * times,
							...(bulk.high !== undefined && { high: bulk.high * times }),
						})),
					};
				}),
		],
	};
}
