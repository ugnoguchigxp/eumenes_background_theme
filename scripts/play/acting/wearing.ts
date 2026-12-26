/**
 * What somebody has on that can be put on them and taken off again. It is drawn of the thing's own meshes, whose corners
 * are laid on them anew for every picture: so it goes with them, and is the same as it was in the hands that it came from.
 */
import {
	BufferAttribute,
	BufferGeometry,
	DynamicDrawUsage,
	Group,
	Matrix4,
	Mesh,
	Quaternion,
	Vector3,
} from "three";
import type { PersonNow, Worn } from "../../../src/play";
import type { Fitted, PropDrawn } from "../../../src/player";
import type { Acted } from "./act";
import {
	belts,
	bracelets,
	collars,
	type Dressed,
	facing,
	type Laid,
	type Model,
	moved,
	pins,
	type Posed,
	type Rig,
	rings,
	spectacles,
	type Stance,
	veils,
} from "./people";
import type { Bones } from "./turns";

type State = Omit<NonNullable<PersonNow["wears"]>[number], "what">;
/** Where a thing is on them, in their own frame, as their bones are turned. */
export type Fit = {
	/** Its middle as it comes there out of hands, or goes back into them. */
	at(bones: Bones): Matrix4;
	/** The hem of what is lifted off a face: the place so many metres to their left, and which way is out from them there. */
	hem?(
		bones: Bones,
		much: number,
		aside: number,
	): { at: Vector3; out: Vector3 };
};
/** The same on the stage, as they stand there. */
export function onStage(
	{ at, hem }: Fit,
	{ root, bones, bowed: bows = bones }: Pick<Acted, "root" | "bones" | "bowed">,
	bowed = false,
): Fitted {
	const own = bowed ? bows : bones;
	return {
		at: at(own).premultiply(root),
		...(hem && {
			hem(much, aside) {
				const { at, out } = hem(own, much, aside);
				return {
					at: at.applyMatrix4(root),
					out: out.transformDirection(root),
				};
			},
		}),
	};
}
type Made = Fit & {
	object: Group;
	/** `bones`: what takes a corner of the shape's own stance to where it is, for each of them. */
	set(bones: readonly Matrix4[], state: State): void;
	dispose(): void;
};
type Shape = {
	geometry: BufferGeometry;
	/** From the thing's middle, as it is held. */
	at: Float32Array<ArrayBuffer>;
	normal: Float32Array<ArrayBuffer>;
	index: ArrayLike<number>;
	sheet?: ArrayLike<number>;
	/** What of it is drawn. */
	own: BufferGeometry;
	place: BufferAttribute;
	way: BufferAttribute;
};

/** A place of the shape's own stance taken along with one bone. */
const goingWith = (bones: Bones, name: string, at: Matrix4) => {
	const rest = bones.rest(name).negate();
	return new Matrix4()
		.compose(bones.at(name), bones.turn(name), new Vector3(1, 1, 1))
		.multiply(new Matrix4().makeTranslation(rest))
		.multiply(at);
};
const same = new Matrix4();
const poseOf = (bones: Bones): Posed => ({
	head: goingWith(bones, "head", same),
	chest: goingWith(bones, "spine_3", same),
});

/** The meshes of a thing, their corners from its middle: a shape and the line round it are of one geometry. */
function shapesOf({ object }: PropDrawn) {
	object.updateMatrixWorld(true);
	const back = object.matrixWorld.clone().invert();
	const shapes = new Map<BufferGeometry, Shape>();
	const worn = new Group();
	object.traverse((it) => {
		if (!(it instanceof Mesh)) return;
		const geometry = it.geometry as BufferGeometry;
		let shape = shapes.get(geometry);
		if (!shape) {
			const own = geometry.clone();
			own.applyMatrix4(back.clone().multiply(it.matrixWorld));
			const [place, way] = ["position", "normal"].map((name) => {
				const put = own.getAttribute(name) as BufferAttribute;
				return put.setUsage(DynamicDrawUsage);
			}) as [BufferAttribute, BufferAttribute];
			shape = {
				geometry,
				at: Float32Array.from(place.array),
				normal: Float32Array.from(way.array),
				index: own.getIndex()!.array,
				...(own.hasAttribute("sheet") && {
					sheet: own.getAttribute("sheet").array,
				}),
				own,
				place,
				way,
			};
			shapes.set(geometry, shape);
		}
		const mesh = new Mesh(shape.own, it.material);
		mesh.castShadow = it.castShadow && !shape.sheet;
		mesh.receiveShadow = it.receiveShadow;
		mesh.frustumCulled = false;
		worn.add(mesh);
	});
	return { object: worn, shapes: [...shapes.values()] };
}

const turn = new Quaternion();
const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
/** Normals turned as their corners' faces have been. */
function followed(shape: Shape, laid: Float32Array) {
	const [was, now] = [shape.at, laid].map((at) => facing(at, shape.index)) as [
		Float32Array,
		Float32Array,
	];
	const out = shape.normal.slice();
	for (let v = 0; v < out.length; v += 3) {
		turn.setFromUnitVectors(a.fromArray(was, v), b.fromArray(now, v));
		c.fromArray(out, v).applyQuaternion(turn).toArray(out, v);
	}
	return out;
}

/** A corner and its normal taken along by the bones that hold it. */
function held(
	{ at, of, hold }: Laid,
	normal: Float32Array,
	bones: readonly Matrix4[],
	v: number,
) {
	b.set(0, 0, 0);
	c.set(0, 0, 0);
	for (let k = 0; k < 4; k++) {
		const much = hold[v * 4 + k]! / 255;
		if (!much) continue;
		const bone = bones[of[v * 4 + k]!]!;
		b.addScaledVector(a.fromArray(at, v * 3).applyMatrix4(bone), much);
		c.addScaledVector(
			a.fromArray(normal, v * 3).transformDirection(bone),
			much,
		);
	}
}

export function wardrobe(model: Model, rig: Rig) {
	const veil = veils(model, rig);
	/** What keeps its shape as it is worn, or is laid into another once. */
	const lays = {
		neck: collars(model, rig),
		hair: pins(model, rig),
		waist: belts(model, rig),
		eyes: spectacles(model, rig),
		wrist: bracelets(model, rig),
		finger: rings(model, rig),
	};
	const bone = (name: string) => rig.names.indexOf(name);

	/** What goes round a neck, into hair or past a belt. */
	function laidOn(
		dressed: Dressed,
		thing: PropDrawn,
		on: Exclude<Worn, "face">,
	): Made {
		const { object, shapes } = shapesOf(thing);
		if (on === "eyes")
			object.traverse((it) => {
				if (it instanceof Mesh) it.castShadow = false;
			});
		const all = shapes.map(({ at }) => at);
		const parts = shapes.map((shape) => {
			const laid = lays[on](dressed, shape.at, all);
			return { shape, laid, normal: followed(shape, laid.at) };
		});
		// (All of it comes there as one, by what there is the most of.)
		const { comes } = parts.reduce((one, it) =>
			it.shape.at.length > one.shape.at.length ? it : one,
		).laid;
		const flat = new Vector3();
		return {
			object,
			at: (bones) => goingWith(bones, comes.bone, comes.at),
			set(bones, { laid: much }) {
				const from = bones[bone(comes.bone)]!.clone().multiply(comes.at);
				for (const { shape, laid, normal } of parts) {
					for (let v = 0; v < shape.at.length / 3; v++) {
						held(laid, normal, bones, v);
						if (much < 1) {
							b.lerp(
								flat.fromArray(shape.at, v * 3).applyMatrix4(from),
								1 - much,
							);
							flat.fromArray(shape.normal, v * 3).transformDirection(from);
							c.lerp(flat, 1 - much);
						}
						shape.place.setXYZ(v, b.x, b.y, b.z);
						c.normalize();
						shape.way.setXYZ(v, c.x, c.y, c.z);
					}
					shape.place.needsUpdate = shape.way.needsUpdate = true;
				}
			},
			dispose() {
				for (const { own } of shapes) own.dispose();
			},
		};
	}

	/** What goes over a head, and before the face. */
	function onFace(dressed: Dressed, thing: PropDrawn): Made {
		const { object, shapes } = shapesOf(thing);
		const cloth = shapes.flatMap((shape) =>
			shape.sheet ? [{ ...shape, sheet: shape.sheet }] : [],
		);
		let fore = 0;
		for (const { sheet } of cloth)
			for (let i = 1; i < sheet.length; i += 2)
				fore = Math.max(fore, sheet[i]!);
		if (!fore) throw new RangeError("a thing before a face has to be a sheet");
		const own = veil(dressed, { low: thing.wears!.low ?? 0, fore });
		const { comes, over, outward } = own;
		return {
			object,
			at: (bones) => goingWith(bones, comes.bone, comes.at),
			hem(bones, much, aside) {
				const posed = poseOf(bones);
				const at = over(posed)(aside, fore, much);
				return { at, out: outward(posed, at) };
			},
			set(bones, state) {
				const posed = {
					head: bones[bone("head")]!,
					chest: bones[bone("spine_3")]!,
				};
				for (const { at, sheet, index, place, way } of cloth) {
					const into = place.array as Float32Array;
					own.hangs(posed, at, sheet, state, into);
					(way.array as Float32Array).set(facing(into, index));
					place.needsUpdate = way.needsUpdate = true;
				}
			},
			dispose() {
				for (const { own } of shapes) own.dispose();
			},
		};
	}

	/** What one person may have on. Its meshes are to go into the same group as they, in their own frame. */
	return (dressed: Dressed) => {
		const all = new Map<PropDrawn, Made>();
		const object = new Group();
		const drop = (thing: PropDrawn, made: Made) => {
			made.object.removeFromParent();
			made.dispose();
			all.delete(thing);
		};
		return {
			object,
			/** Has these made, and lets go of all others. */
			fits(things: readonly PropDrawn[]) {
				for (const [thing, made] of all)
					if (!things.includes(thing)) drop(thing, made);
				for (const thing of things) {
					if (!thing.wears) throw new RangeError("nobody can have that on");
					if (!all.has(thing)) {
						const { on } = thing.wears;
						const made =
							on === "face"
								? onFace(dressed, thing)
								: laidOn(dressed, thing, on);
						all.set(thing, made);
						object.add(made.object);
					}
					// (All of it is to be seen as it is got ready.)
					all.get(thing)!.object.visible = true;
				}
			},
			of(thing: PropDrawn): Fit {
				const made = all.get(thing);
				if (!made) throw new RangeError("it has not been fitted to them");
				return made;
			},
			/** Has them wear just these. */
			set(
				wears: PersonNow["wears"],
				prop: (name: string) => PropDrawn,
				joints: Float32Array,
				stance: Stance,
			) {
				for (const { object } of all.values()) object.visible = false;
				if (!wears) return;
				const bones = moved(rig, joints, stance);
				for (const { what, ...state } of wears) {
					const made = all.get(prop(what));
					if (!made) throw new RangeError(`${what} has not been fitted`);
					made.object.visible = true;
					made.set(bones, state);
				}
			},
			dispose() {
				for (const [thing, made] of all) drop(thing, made);
			},
		};
	};
}
