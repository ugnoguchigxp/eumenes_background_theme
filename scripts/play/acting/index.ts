/**
 * People who act: each is made of what is asked of them, and stands, walks, looks, speaks, picks things up and carries
 * them as the scene has it. One set of them shares its tailor and its pictures.
 */
import { Matrix4, Mesh, SkinnedMesh, type Material } from "three";
import type { PersonDrawn } from "../../../src/player";
import { ready } from "../asked";
import { acting } from "./act";
import { bulkOf } from "./bulk";
import { builtOf } from "./built";
import { facing, shapes, weights } from "./faces";
import {
	actor,
	type Asked,
	blinking,
	type Dressed,
	dresser,
	maker,
	type Model,
	pictures,
	settled,
	skinOf,
	understood,
} from "./people";

/** How many people are kept in numbers: more than are ever cast in one work. */
const KEPT = 16;

/** Who is asked for, ready to act. */
export function castOf(asked: Readonly<Record<string, unknown>>) {
	const person = settled(understood(asked) as Asked);
	return ready.includes(person.pose)
		? person
		: { ...person, pose: ready[person.seed % ready.length]! };
}

/** How each moves of whom a script asks for, without anybody drawn. */
export function bodiesOf(model: Model) {
	const { rig, dress } = dresser(model);
	return (asked: Readonly<Record<string, unknown>>) =>
		builtOf(rig, dress(castOf(asked))).body;
}

export function createActors(model: Model) {
	const { rig, dress, shut } = dresser(model);
	const arts = pictures();
	const lids = blinking(8);
	const make = maker(model);
	/** Whoever has been asked for of late: how somebody moves is wanted each time that a work changes. */
	const known = new Map<string, ReturnType<typeof made>>();
	function made(asked: Readonly<Record<string, unknown>>) {
		const person = castOf(asked);
		const dressed: Dressed = dress(person);
		/** The faces that they can make: made when they are first drawn, and so not in the middle of a performance. */
		let faces: Float32Array[] | undefined;
		return {
			person,
			dressed,
			built: builtOf(rig, dressed),
			faces: () => (faces ??= shapes(make, person)),
		};
	}
	function of(asked: Readonly<Record<string, unknown>>) {
		const key = JSON.stringify(asked);
		const one = known.get(key) ?? made(asked);
		known.delete(key);
		known.set(key, one);
		if (known.size > KEPT) known.delete(known.keys().next().value!);
		return one;
	}
	return {
		body: (asked: Readonly<Record<string, unknown>>) => of(asked).built.body,
		/** `asked` is what a work says of one of its cast. */
		person(asked: Readonly<Record<string, unknown>>): PersonDrawn {
			const { person, dressed, built, faces } = of(asked);
			const one = actor(model, rig, arts);
			one.show(dressed, shut(person));
			const face = facing(one, person, dressed.made.at, faces());
			const act = acting(built);
			const { skin, warmth } = person.look;
			const bulk = bulkOf(one.group, rig, dressed, skinOf(skin, warmth));
			const held = new Matrix4();
			const { group } = one;
			return {
				object: group,
				body: built.body,
				eyes: built.eyes,
				stand(now, second, around) {
					const { stance, root, holds } = act(now, second, around);
					root.decompose(group.position, group.quaternion, group.scale);
					one.stand(stance);
					face(
						lids(second + (person.seed % 13) * 0.61),
						weights(now, person.seed),
					);
					if (holds) held.copy(holds);
				},
				hands: (into) => into.copy(held),
				...bulk,
				dispose() {
					group.traverse((it) => {
						if (!(it instanceof Mesh)) return;
						if (it instanceof SkinnedMesh) it.skeleton.dispose();
						it.geometry.dispose();
						for (const m of [it.material].flat() as Material[]) m.dispose();
					});
				},
			};
		},
	};
}
