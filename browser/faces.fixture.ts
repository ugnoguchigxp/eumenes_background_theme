/** Faces by themselves, from near and from afar, for their pictures to be counted. */
import * as THREE from "three";
import { facing, shapes } from "../scripts/play/acting/faces";
import { castOf } from "../scripts/play/acting/index";
import {
	actor,
	dresser,
	maker,
	pictures,
	readModel,
} from "../scripts/play/acting/people";

const bytes = await (await fetch("/people.bin")).arrayBuffer();
const model = readModel(new Uint8Array(bytes));
const { rig, dress, shut } = dresser(model);
const make = maker(model);
const arts = pictures();
const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
renderer.setPixelRatio(1);

/** A person, to be seen with their eyes so far shut and so much of each mood and mouth, in a square so many dots wide. */
function face(who: Record<string, unknown>) {
	const person = castOf(who);
	const dressed = dress(person);
	const one = actor(model, rig, arts);
	one.show(dressed, shut(person));
	const { at, joints } = dressed.made;
	const set = facing(one, person, at, shapes(make, person));
	const eyes = ["left_eye", "right_eye"].map((name) =>
		new THREE.Vector3().fromArray(joints, rig.names.indexOf(name) * 3),
	);
	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0x808080);
	const sun = new THREE.DirectionalLight(0xffffff, Math.PI);
	sun.position.set(0, 1, 3);
	scene.add(sun, one.group);
	/** The dots of a frame round the eyes or the mouth, so many across, with the eyes turned so many degrees down and aside. */
	const drawn = (
		wide: number,
		where: "eyes" | "mouth",
		blink: number,
		moods: readonly number[],
		[down, aside]: readonly [number, number] = [0, 0],
	) => {
		const turn = new THREE.Quaternion().setFromEuler(
			new THREE.Euler((down * Math.PI) / 180, (aside * Math.PI) / 180, 0),
		);
		const turns = new Map(
			["left_eye", "right_eye"].map((name) => [name, turn]),
		);
		one.stand({ turns, hips: new THREE.Vector3() });
		set(blink, moods);
		const middle = eyes[0]!.clone().lerp(eyes[1]!, 0.5);
		if (where === "mouth") middle.y -= 0.065;
		// (As far off as they are in a play: lines are drawn by how far that is.)
		const size = where === "eyes" ? [0.11, 0.036] : [0.06, 0.03];
		const camera = new THREE.PerspectiveCamera(5, size[0]! / size[1]!, 0.1, 9);
		const off = size[1]! / 2 / Math.tan((2.5 * Math.PI) / 180);
		camera.position.copy(middle).z += off + 0.1;
		camera.lookAt(middle);
		const [w, h] = [wide, Math.round((wide * size[1]!) / size[0]!)];
		renderer.setSize(w, h, false);
		renderer.render(scene, camera);
		const gl = renderer.getContext();
		const dots = new Uint8Array(w * h * 4);
		gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, dots);
		return Array.from({ length: w * h }, (_, i) => [
			...dots.subarray(i * 4, i * 4 + 3),
		]);
	};
	type Asked = Parameters<typeof drawn>;
	return {
		/** The part of its dots that are dark, and that are white. */
		counted(...asked: Asked) {
			const dots = drawn(...asked);
			const part = (is: (dot: number[]) => boolean) =>
				dots.filter(is).length / dots.length;
			return {
				dark: part((dot) => Math.max(...dot) < 90),
				white: part((dot) => Math.min(...dot) > 170),
			};
		},
		/** The part of its dots that are skin while the eyes look ahead, and something else once they are turned. */
		covered(turned: readonly [number, number], moods: readonly number[]) {
			const [ahead, now] = [[0, 0] as const, turned].map((to) =>
				drawn(440, "eyes", 0, moods, to),
			);
			const off = (a: number[], b: number[]) =>
				a.reduce((sum, it, k) => sum + Math.abs(it - b[k]!), 0);
			// (Skin is what is like the place between the eyes.)
			const skin = ahead![Math.floor(ahead!.length / 2 + 220)]!;
			const others = ahead!.filter(
				(dot, i) => off(dot, skin) < 70 && off(dot, now![i]!) > 90,
			);
			return others.length / ahead!.length;
		},
	};
}
declare global {
	interface Window {
		face: typeof face;
	}
}
window.face = face;
