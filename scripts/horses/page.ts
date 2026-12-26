/** The page that horses are looked at on; `window.horseBench` is what pictures are taken with. */
import {
	AmbientLight,
	Color,
	DirectionalLight,
	Fog,
	Mesh,
	MeshLambertMaterial,
	PCFSoftShadowMap,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	WebGLRenderer,
} from "three";
import { createHorse, type Horse, type HorseAsked } from "../../src/algorithms/horse";
import { horseAt, type HorseNow, still } from "../../src/algorithms/horse/motion";
import { drawHorse, type HorseDrawn } from "../../src/props/horse/drawn";

/** Where one looks from: radians round it from before it, and up; how many of its heights away, and at what of it. */
export type View = {
	turn: number;
	up?: number;
	far?: number;
	at?: readonly [x: number, y: number, z: number];
	/** Metres that it is seen by in place of its own height, to see how large it is. */
	scale?: number;
	fov?: number;
};
export type Shown = {
	asked: Partial<HorseAsked>;
	seed?: number;
	view: View;
	now?: Omit<HorseNow, "seed">;
};

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;
document.body.append(renderer.domElement);
const scene = new Scene();
scene.background = new Color("#b9b6ae");
scene.fog = new Fog("#b9b6ae", 14, 30);
const ground = new Mesh(
	new PlaneGeometry(80, 80),
	new MeshLambertMaterial({ color: "#a39f95" }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
const sun = new DirectionalLight("#fff6e8", 2.6);
sun.position.set(3.2, 6, 4.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6 });
scene.add(ground, sun, new AmbientLight("#cfd6e0", 1.1));
const camera = new PerspectiveCamera(26, 1, 0.05, 60);

let last: { key: string; drawn: HorseDrawn; horse: Horse } | undefined;
function horseOf(asked: Partial<HorseAsked>, seed: number) {
	const key = JSON.stringify([asked, seed]);
	if (last?.key === key) return last;
	if (last) {
		scene.remove(last.drawn.object);
		last.drawn.dispose();
	}
	const horse = createHorse(asked, seed);
	const drawn = drawHorse(horse);
	scene.add(drawn.object);
	last = { key, drawn, horse };
	return last;
}
const bench = {
	size(wide: number, high: number) {
		renderer.setPixelRatio(1);
		renderer.setSize(wide, high);
		camera.aspect = wide / high;
	},
	picture({ asked, seed = 1, view, now }: Shown) {
		const { drawn, horse } = horseOf(asked, seed);
		const { high } = horse.measures;
		drawn.pose(now ? horseAt(horse, { ...now, seed }) : still(horse));
		const { turn, up = 0.08, far = 3.9, at = [0, 0.68, 0.14], fov = 26, scale: by = high } = view;
		camera.fov = fov;
		camera.updateProjectionMatrix();
		const to = at.map((it) => it * by) as [number, number, number];
		const off = far * by;
		camera.position.set(
			to[0] + Math.sin(turn) * Math.cos(up) * off,
			Math.max(0.06, to[1] + Math.sin(up) * off),
			to[2] + Math.cos(turn) * Math.cos(up) * off,
		);
		camera.lookAt(...to);
		renderer.render(scene, camera);
		return renderer.domElement.toDataURL("image/webp", 0.92);
	},
};
declare global {
	interface Window {
		horseBench?: typeof bench;
	}
}
window.horseBench = bench;
