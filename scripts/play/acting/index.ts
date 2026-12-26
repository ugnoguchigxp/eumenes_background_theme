/**
 * People who act: each is made of what is asked of them, and stands, walks, looks, speaks, picks things up and carries
 * them as the scene has it. One set of them shares its tailor and its pictures.
 */
import { Matrix4, Mesh, SkinnedMesh, type Material } from "three";
import { isDown, type PersonNow } from "../../../src/play";
import type { PersonDrawn } from "../../../src/player";
import { ready } from "../asked";
import { acting } from "./act";
import { blazing } from "./blazing";
import { bulkOf } from "./bulk";
import { builtOf } from "./built";
import { large, largeBody } from "./giants";
import { facing, shapes, weights } from "./faces";
import { nodsOff, sighs } from "./outbursts";
import { buries } from "./signs";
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
import { eased } from "./turns";
import { onStage, wardrobe } from "./wearing";

/** How many people are kept in numbers: more than are ever cast in one work. */
const KEPT = 16;

/** Who is asked for, ready to act. */
export function castOf(asked: Readonly<Record<string, unknown>>) {
	const read = understood(asked) as Asked;
	const rawWear =
		asked.wear && typeof asked.wear === "object" && !Array.isArray(asked.wear)
			? (asked.wear as Record<string, unknown>)
			: undefined;
	const withDefaults: Asked =
		rawWear && !("slung" in rawWear)
			? { ...read, wear: { ...read.wear, slung: "none" } }
			: read;
	const person = settled(withDefaults);
	return ready.includes(person.pose)
		? person
		: { ...person, pose: ready[person.seed % ready.length]! };
}

/** The measurements of a person without drawing them. */
export function builtFor(model: Model) {
	const { rig, dress } = dresser(model);
	return (asked: Readonly<Record<string, unknown>>) =>
		builtOf(rig, dress(castOf(asked)));
}

/** How each moves of whom a script asks for, without anybody drawn. */
export function bodiesOf(model: Model) {
	const built = builtFor(model);
	return (asked: Readonly<Record<string, unknown>>) =>
		largeBody(built(asked).body, castOf(asked).times);
}

/** How far the eyes are shut of whoever nods off, sighs with relief, has their hand over them, or has fallen flat or on their face, or sleeps: until they get up. (Over a chair they stay open: it is no more than a mishap.) */
const shutBy = ({ startle, sits, rises, gesture }: PersonNow) => {
	if (rises) return rises.was.sits ? 0 : 1 - eased(rises.since, 0.1, 0.6);
	if (gesture?.how === "doze") return nodsOff(gesture).sunk;
	if (gesture?.how === "relief") return sighs(gesture.since);
	if (gesture?.how === "face-palm") return buries(gesture);
	if (!startle || !isDown(startle.how) || sits) return 0;
	const { how, since, long } = startle;
	return how === "asleep"
		? eased(since, long - 1, long - 0.1)
		: eased(since, 0.6, 1.2);
};

export function createActors(model: Model) {
	const { rig, dress, shut } = dresser(model);
	const arts = pictures();
	const lids = blinking(8);
	const make = maker(model);
	const wardrobes = wardrobe(model, rig);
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
		/** Reuse the dressed actor for footsteps, and let the editor prepare faces between frames. */
		built: (asked: Readonly<Record<string, unknown>>) => of(asked).built,
		prepareFace(asked: Readonly<Record<string, unknown>>) {
			of(asked).faces();
		},
		body(asked: Readonly<Record<string, unknown>>) {
			const { built, person } = of(asked);
			return largeBody(built.body, person.times);
		},
		/** `asked` is what a work says of one of its cast. */
		person(asked: Readonly<Record<string, unknown>>): PersonDrawn {
			const { person, dressed, built, faces } = of(asked);
			const one = actor(model, rig, arts);
			one.show(dressed, shut(person));
			const face = facing(one, person, dressed.made.at, faces());
			const wears = wardrobes(dressed);
			const act = acting(built, wears.of);
			const { skin, warmth, tint, hue } = person.look;
			const tone = skinOf(skin, warmth, tint, hue);
			const bulk = bulkOf(one.group, rig, dressed, tone);
			const held = new Matrix4();
			const { group } = one;
			group.add(wears.object);
			const blazes = blazing(group, built);
			/** How they stand since they were last asked to. */
			let last: ReturnType<typeof act> | undefined;
			const drawn: PersonDrawn = {
				object: group,
				body: built.body,
				eyes: built.eyes,
				reach: built.reach,
				stature: built.stature,
				stand(now, second, around) {
					last = act(now, second, around);
					const { stance, root, holds } = last;
					root.decompose(group.position, group.quaternion, group.scale);
					one.stand(stance);
					wears.set(now.wears, around.prop, dressed.made.joints, stance);
					face(
						Math.max(lids(second + (person.seed % 13) * 0.61), shutBy(now)),
						weights(now, person.seed),
					);
					blazes(now, second);
					if (holds) held.copy(holds);
				},
				hands: (into) => into.copy(held),
				fits: wears.fits,
				fitted(thing, bowed) {
					if (!last) throw new RangeError("they do not stand yet");
					return onStage(wears.of(thing), last, bowed);
				},
				...bulk,
				dispose() {
					// (What they have on is of materials that are the thing's.)
					wears.dispose();
					group.traverse((it) => {
						if (!(it instanceof Mesh)) return;
						if (it instanceof SkinnedMesh) it.skeleton.dispose();
						it.geometry.dispose();
						for (const m of [it.material].flat() as Material[]) m.dispose();
					});
				},
			};
			return large(drawn, person.times);
		},
	};
}
