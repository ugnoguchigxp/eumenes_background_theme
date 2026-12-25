/** One dressed person on the screen: meshes on bones, and the line round them. */
import * as THREE from "three";
import type { Dressed } from "./dress";
import { gazes, glancing, lined, softened, zones } from "./head";
import type { Model } from "./model";
import { paints } from "./paint";
import type { Art, Piece } from "./piece";
import type { Rig, Stance } from "./rig";
import { celled, clothTone, outline, paleTone } from "./toon";

/** Pictures by what is drawn on them: the same one is drawn once, at a `part` of its full size. */
export function pictures(part = 1) {
	const known = new Map<string, THREE.CanvasTexture>();
	return {
		of(art: Art) {
			const own = known.get(art.key);
			if (own) {
				// The last used come last.
				known.delete(art.key);
				known.set(art.key, own);
				return own;
			}
			const canvas = document.createElement("canvas");
			canvas.width = art.width * part;
			canvas.height = art.height * part;
			const on = canvas.getContext("2d")!;
			on.scale(part, part);
			art.draw(on);
			const made = new THREE.CanvasTexture(canvas);
			made.colorSpace = THREE.SRGBColorSpace;
			made.flipY = false;
			made.anisotropy = 8;
			known.set(art.key, made);
			for (const [key, old] of known) {
				if (known.size <= 96) break;
				old.dispose();
				known.delete(key);
			}
			return made;
		},
	};
}
const list = (array: Float32Array, size: number) =>
	new THREE.BufferAttribute(array, size);

export function actor(
	model: Model,
	rig: Rig,
	arts: ReturnType<typeof pictures>,
) {
	const { corners: n } = model;
	const group = new THREE.Group();
	const bones = rig.names.map((name) => {
		const bone = new THREE.Bone();
		bone.name = name;
		return bone;
	});
	rig.parents.forEach((up, j) => {
		(up < 0 ? group : bones[up]!).add(bones[j]!);
	});
	const skeleton = new THREE.Skeleton(
		bones,
		bones.map(() => new THREE.Matrix4()),
	);
	const wide = { value: 0.0011 };
	const own = paints(model);
	const glances = glancing(model, rig);
	const none = new THREE.Matrix4();
	const everywhere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
	const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => {
		const it = new THREE.SkinnedMesh(g, m);
		it.bind(skeleton, none);
		it.frustumCulled = false;
		// Said once: it would be worked out corner by corner for every new shape.
		it.boundingSphere = everywhere;
		group.add(it);
		return it;
	};
	/** `at` is what holds each corner, or one bone for all. */
	const hold = (
		g: THREE.BufferGeometry,
		held: { of: Uint8Array; hold: Uint8Array },
	) => {
		g.setAttribute("skinIndex", new THREE.BufferAttribute(held.of, 4));
		g.setAttribute("skinWeight", new THREE.BufferAttribute(held.hold, 4, true));
	};

	const place = list(new Float32Array(n * 3), 3);
	const normal = list(new Float32Array(n * 3), 3);
	const round = list(new Float32Array(n * 3), 3);
	/** How far each corner goes when the eyes shut. */
	const shut = list(new Float32Array(n * 3), 3);
	const same = {
		rest: list(model.at, 3),
		zone: list(zones(model), 3),
		gaze: list(gazes(model), 3),
		line: list(lined(model), 1),
	};
	const shape = (index: Uint16Array, lit: THREE.BufferAttribute) => {
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", place);
		g.setAttribute("normal", lit);
		for (const [name, it] of Object.entries(same)) g.setAttribute(name, it);
		g.morphAttributes.position = [shut];
		g.morphTargetsRelative = true;
		hold(g, rig);
		g.setIndex(new THREE.BufferAttribute(index, 1));
		return g;
	};
	const skin = mesh(shape(model.parts.skin, round), own.skin);
	const skinLine = mesh(
		shape(model.parts.skin, normal),
		outline(wide, null, own.skinTone),
	);
	const eye = mesh(shape(model.parts.eye, normal), own.eye);
	skin.castShadow = true;
	skin.receiveShadow = true;

	const cloth = {
		at: 0.24,
		tone: new THREE.Color(...clothTone),
		pale: new THREE.Color(...paleTone),
	};
	let worn: THREE.SkinnedMesh[] = [];
	/** Materials outlive what is worn: a screen takes long to learn one anew. */
	const known: Record<
		"thin" | "thick",
		{ cel: THREE.MeshLambertMaterial; line: THREE.MeshBasicMaterial }[]
	> = { thin: [], thick: [] };
	const glasses: THREE.MeshBasicMaterial[] = [];
	let used = { thin: 0, thick: 0, glass: 0 };
	const tinted = (map: THREE.Texture) => {
		const it = (glasses[used.glass++] ??= new THREE.MeshBasicMaterial({
			map,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide,
		}));
		it.map = map;
		return it;
	};
	const painted = (thin: boolean, map: THREE.Texture) => {
		const kind = thin ? "thin" : "thick";
		const it = (known[kind][used[kind]++] ??= {
			cel: celled(
				new THREE.MeshLambertMaterial({
					map,
					side: thin ? THREE.DoubleSide : THREE.FrontSide,
					shadowSide: THREE.DoubleSide,
				}),
				cloth,
			),
			line: outline(wide, map),
		});
		it.cel.map = map;
		it.line.map = map;
		return it;
	};
	const wear = (piece: Piece) => {
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", list(piece.at, 3));
		g.setAttribute("normal", list(piece.normal, 3));
		g.setAttribute("uv", list(piece.uv, 2));
		const line = piece.line ?? new Float32Array(piece.at.length / 3).fill(1);
		g.setAttribute("line", list(line, 1));
		hold(g, piece);
		g.setIndex(new THREE.BufferAttribute(piece.index, 1));
		if (piece.translucent) {
			const it = mesh(g, tinted(arts.of(piece.art)));
			it.castShadow = false;
			it.receiveShadow = false;
			it.name = piece.name;
			worn.push(it);
			return;
		}
		const { cel, line: round } = painted(!!piece.thin, arts.of(piece.art));
		const it = mesh(g, cel);
		it.castShadow = !piece.shadowless;
		it.receiveShadow = true;
		it.name = piece.name;
		worn.push(it, mesh(g, round));
	};
	let joints: Float32Array = new Float32Array(rig.names.length * 3);
	/** 1 shuts the eyes. */
	const blink = (much: number) => {
		own.blink(much);
		for (const it of [skin, skinLine]) it.morphTargetInfluences = [much];
	};
	return {
		group,
		paints: own,
		/** How thick the line is, as a part of how far away it is seen from. */
		line: wide,
		/** `closed` is the same person with shut eyes, for `blink`. */
		show(
			{ person, made, pieces, bare, skin: at }: Dressed,
			closed?: Dressed["made"],
		) {
			for (const it of worn) {
				it.geometry.dispose();
				it.removeFromParent();
			}
			worn = [];
			used = { thin: 0, thick: 0, glass: 0 };
			place.array.set(at);
			normal.array.set(made.normal);
			round.array.set(softened(model, made));
			if (closed)
				for (let i = 0; i < n * 3; i++)
					shut.array[i] = closed.at[i]! - made.at[i]!;
			for (const it of [place, normal, round]) it.needsUpdate = true;
			// The shut eyes are kept in a picture of the geometry's own: a new one for new eyes. They share
			// their corners, so all of them go at once.
			for (const it of [skin, skinLine, eye]) it.geometry.dispose();
			skin.geometry = shape(bare, round);
			skinLine.geometry = shape(bare, normal);
			eye.geometry = shape(model.parts.eye, normal);
			// Whoever was caught blinking does not stay so.
			blink(0);
			own.wear(person, made.at, made.drawing);
			if (closed) own.shuts(person, closed.at);
			for (const piece of pieces) wear(piece);
			joints = made.joints;
			bones.forEach((_, j) => {
				skeleton.boneInverses[j]!.makeTranslation(
					-joints[j * 3]!,
					-joints[j * 3 + 1]!,
					-joints[j * 3 + 2]!,
				);
			});
		},
		stand({ turns, hips }: Stance) {
			bones.forEach((bone, j) => {
				const up = rig.parents[j]!;
				bone.position.fromArray(joints, j * 3);
				if (up < 0) bone.position.add(hips);
				else bone.position.sub(new THREE.Vector3().fromArray(joints, up * 3));
				const name = rig.names[j]!;
				const turn = name.endsWith("_eye") ? undefined : turns.get(name);
				if (turn) bone.quaternion.copy(turn);
				else bone.quaternion.identity();
			});
			own.look(glances(place.array, joints, (name) => turns.get(name)));
			group.updateMatrixWorld(true);
		},
		blink,
	};
}
