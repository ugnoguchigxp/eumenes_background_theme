/** People on the screen: the lamp, the ground, and where they are looked at from. */
import * as THREE from "three";
import { actor, pictures } from "./actor";
import type { Person } from "./asked";
import { dresser, type Dressed } from "./dress";
import type { Model } from "./model";
import { fileOf } from "./file";
import { gathered, laidOut } from "./laid";
import { blinking, type Motion, motions } from "./motion";
import { stood } from "./pose";
import { moved, type Rig, type Stance } from "./rig";

/** What a picture is of. */
export type View =
	| "body"
	| "upper"
	| "lower"
	| "bust"
	| "hair"
	| "face"
	| "eyes"
	| "mouth"
	| "feet";
/** What is in the middle of the picture, and how many metres high the picture is there. */
export interface Aim {
	at: THREE.Vector3;
	size: number;
	/** Seen from an angle to their left and from above. */
	angle: number;
	tilt?: number;
}
/** From the eyes, in metres. */
const round: Record<
	Exclude<View, "body" | "upper" | "lower" | "feet">,
	{ up: number; back: number; size: number }
> = {
	bust: { up: -0.2, back: 0.08, size: 0.98 },
	hair: { up: 0.012, back: 0.07, size: 0.52 },
	face: { up: 0.006, back: 0.06, size: 0.4 },
	eyes: { up: 0.004, back: 0.02, size: 0.17 },
	mouth: { up: -0.047, back: 0.02, size: 0.17 },
};

function motionsOf(rig: Rig, { made, person, fit }: Dressed): Motion[] {
	const who = { rig, joints: made.joints, sight: made.sight, age: person.age };
	return motions(who, fit);
}

/** `part`: of its full size every picture on the clothes is drawn at, for views that are small. */
export function scene(renderer: THREE.WebGLRenderer, model: Model, part = 1) {
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	renderer.toneMapping = THREE.NoToneMapping;
	const { rig, dress, shut } = dresser(model);
	const one = actor(model, rig, pictures(part));
	const all = new THREE.Scene();
	all.background = new THREE.Color(0xfbfaf6);
	all.add(one.group);

	const shade = document.createElement("canvas");
	shade.width = shade.height = 128;
	const on = shade.getContext("2d")!;
	const fade = on.createRadialGradient(64, 64, 8, 64, 64, 64);
	fade.addColorStop(0, "rgba(70,60,60,.42)");
	fade.addColorStop(0.55, "rgba(70,60,60,.26)");
	fade.addColorStop(1, "rgba(70,60,60,0)");
	on.fillStyle = fade;
	on.fillRect(0, 0, 128, 128);
	const ground = new THREE.Mesh(
		new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
		new THREE.MeshBasicMaterial({
			map: new THREE.CanvasTexture(shade),
			transparent: true,
			depthWrite: false,
		}),
	);
	all.add(ground);

	// Light is counted so that a face turned to it has just its own colour.
	const sun = new THREE.DirectionalLight(0xffffff, Math.PI);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.bias = -0.0008;
	sun.shadow.normalBias = 0.004;
	sun.shadow.radius = 1.5;
	all.add(sun, sun.target);

	let now: Dressed | undefined;
	let stance: Stance | undefined;
	const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 40);
	const stand = (to: Stance) => {
		stance = to;
		one.stand(to);
	};
	const spot = (view: View): Pick<Aim, "at" | "size"> => {
		if (!now || !stance) throw new Error("nobody is here");
		const eyes = now.made.eyes[1]! + now.lift;
		// All to one scale, but for the few who would stand out of the picture with their hair.
		if (view === "body") {
			const size = Math.max(2.12, eyes + 0.29);
			return { at: new THREE.Vector3(0, size / 2 - 0.038, 0), size };
		}
		// Clothes: from over the head to the knees, and from the waist to the ground.
		if (view === "upper")
			return { at: new THREE.Vector3(0, eyes * 0.7, 0), size: eyes * 0.84 };
		if (view === "lower")
			return { at: new THREE.Vector3(0, eyes * 0.31, 0), size: eyes * 0.72 };
		if (view === "feet")
			return { at: new THREE.Vector3(0, 0.12, 0.05), size: 0.56 };
		const { up, back, size } = round[view];
		const at = new THREE.Vector3(...now.made.eyes)
			.add(new THREE.Vector3(0, up + now.lift, -back))
			.add(stance.hips);
		return { at, size };
	};
	/** Whoever holds an elbow out is moved over, and only then made smaller, so that no arm is cut off. */
	const within = (
		{ at, size }: Pick<Aim, "at" | "size">,
		view: View,
		angle: number,
		wide: number,
	) => {
		if (view !== "body" || !now || !stance) return { at, size };
		const { joints } = now.made;
		const bones = moved(rig, joints, stance);
		const side = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle));
		const ends = rig.names.flatMap((name, j) =>
			/_(elbow|hand)$/.test(name)
				? [
						new THREE.Vector3()
							.fromArray(joints, j * 3)
							.applyMatrix4(bones[j]!)
							.dot(side),
					]
				: [],
		);
		const [from, to] = [Math.min(...ends) - 0.13, Math.max(...ends) + 0.13];
		const half = (size * wide) / 2;
		if (from >= -half && to <= half) return { at, size };
		return {
			at: at.clone().addScaledVector(side, (from + to) / 2),
			size: Math.max(size, (to - from) / wide),
		};
	};
	const aim = (
		{ at, size, angle, tilt = 0 }: Aim,
		wide: number,
		high: number,
	) => {
		// A whole body is seen from further off than a face.
		camera.fov = 18 - 4 * Math.min(1, Math.max(0, (size - 0.5) / 1.5));
		camera.aspect = wide;
		const half = Math.tan((camera.fov * Math.PI) / 360);
		const far = size / (2 * half);
		const up = tilt + 0.012 * Math.min(1, size);
		camera.position
			.set(
				Math.sin(angle) * Math.cos(up) * far,
				Math.sin(up) * far,
				Math.cos(angle) * Math.cos(up) * far,
			)
			.add(at);
		camera.lookAt(at);
		camera.updateProjectionMatrix();
		sun.target.position.copy(at);
		// Beside the camera, and closer to it for a face, whose cheek is to stay in the light.
		const beside = angle - 0.18 - 0.14 * Math.min(1, size / 1.5);
		sun.position.set(Math.sin(beside) * 2, 1.2, Math.cos(beside) * 2).add(at);
		// Near by the shade of a lock has to have a clean edge.
		const reach = Math.max(0.17, size * 0.75);
		Object.assign(sun.shadow.camera, {
			left: -reach,
			right: reach,
			top: reach,
			bottom: -reach,
			near: 0.3,
			far: 5,
		});
		sun.shadow.camera.updateProjectionMatrix();
		// So many dots thick, whatever the picture's height; near by it does not grow further.
		const dots = Math.max(1.6, Math.min(high / 290, 1.1 + high / 700));
		one.line.value = (dots * 2 * half) / high;
		return camera;
	};
	return {
		all,
		camera,
		/** `moving` people can blink; it takes a little longer. */
		show(person: Person, moving = false) {
			now = dress(person);
			one.show(now, moving ? shut(person) : undefined);
			const { made, fit } = now;
			stand(stood(rig, made.joints, fit, person.age, made));
			ground.scale.set(0.74, 1, 0.42);
			ground.position.set(0, 0.001, 0.03);
			one.group.position.y = now.lift;
			return made;
		},
		stand,
		/** The person who is here as a glTF file: drawn, or `plain`, for a scene with lamps of its own. */
		async file(plain = false) {
			if (!now) throw new Error("nobody is here");
			const { person, pieces } = now;
			const laid = await laidOut(renderer, model, one.paints.flat, now.made.at);
			return fileOf({
				model,
				rig,
				dressed: now,
				closed: shut(person),
				motions: motionsOf(rig, now),
				laid,
				plain,
				tone: one.paints.shade.toArray(),
				cloth: pieces.length ? await gathered(pieces) : undefined,
			});
		},
		/** What the person can be seen doing, by name. */
		motions(): Record<string, (second: number) => void> {
			if (!now) throw new Error("nobody is here");
			return Object.fromEntries(
				motionsOf(rig, now).map((it) => {
					const lids = blinking(8);
					return [
						it.name,
						(second: number) => {
							stand(it.at(second % it.seconds));
							one.blink(lids(second));
						},
					];
				}),
			);
		},
		spot,
		aim,
		/** Looks at them from an angle to their left. `wide` is the picture's width by its height. */
		look: (view: View, angle: number, wide: number, high = 1080) =>
			aim({ ...within(spot(view), view, angle, wide), angle }, wide, high),
	};
}
