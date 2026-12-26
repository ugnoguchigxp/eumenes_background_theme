/**
 * Trains (../src/parts/trains/three.ts) on bare ground in three.js's own light, for the browser test
 * beside this and for a page of one's own. `showTrains` draws a formation and gives back a picture.
 */
import {
	AmbientLight,
	Color,
	DirectionalLight,
	PerspectiveCamera,
	PlaneGeometry,
	Mesh,
	MeshStandardMaterial,
	Scene,
	Vector3,
	WebGLRenderer,
} from "three";
import type { TrainName } from "../src/algorithms/train";
import { createSceneTrains } from "../src/parts/trains/three";

export type TrainsAsked = {
	name: TrainName;
	cars: number;
	view: "side" | "front";
};
const canvas = document.createElement("canvas");
canvas.width = 960;
canvas.height = 540;
document.body.append(canvas);
const renderer = new WebGLRenderer({
	canvas,
	antialias: true,
	preserveDrawingBuffer: true,
});
renderer.setSize(960, 540);
const scene = new Scene();
scene.background = new Color(0x8a8f92);
scene.add(new AmbientLight(0xffffff, 0.75));
const sun = new DirectionalLight(0xffffff, 1.6);
sun.position.set(18, 30, 12);
scene.add(sun);
const ground = new Mesh(
	new PlaneGeometry(220, 220),
	new MeshStandardMaterial({ color: 0x7d807c }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);
const camera = new PerspectiveCamera(42, 960 / 540, 0.1, 500);

export function showTrains(asked: TrainsAsked) {
	const trains = createSceneTrains(asked.name);
	const formation = trains.formation(asked.cars, 7);
	scene.add(formation);
	const long = formation.userData.long as number;
	const [at, to] =
		asked.view === "side"
			? [new Vector3(long * 0.85, 6, 0), new Vector3(0, 1.7, 0)]
			: [new Vector3(16, 9, long * 0.72), new Vector3(0, 1.6, 0)];
	camera.position.copy(at);
	camera.lookAt(to);
	renderer.render(scene, camera);
	const url = canvas.toDataURL("image/png");
	const gl = renderer.getContext();
	const pixels = new Uint8Array(960 * 540 * 4);
	gl.readPixels(0, 0, 960, 540, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
	const seen = new Set<number>();
	for (let i = 0; i < pixels.length; i += 4)
		seen.add((pixels[i]! << 16) | (pixels[i + 1]! << 8) | pixels[i + 2]!);
	scene.remove(formation);
	return {
		url,
		error: 0,
		long,
		children: formation.children.filter((c) => c.type === "Group").length,
		colours: seen.size,
	};
}
(window as unknown as Record<string, unknown>).showTrains = showTrains;
