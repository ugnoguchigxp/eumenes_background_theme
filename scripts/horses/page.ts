/** The page that horses are looked at on; `window.horseBench` is what pictures are taken with. */
import {
	createHorse,
	type Horse,
	type HorseAsked,
} from "../../src/algorithms/horse";
import {
	horseAt,
	type HorseNow,
	still,
} from "../../src/algorithms/horse/motion";
import { drawHorse, type HorseDrawn } from "../../src/props/horse/drawn";
import { stand } from "./stand";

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

const { renderer, scene, camera } = stand({ preserveDrawingBuffer: true });
document.body.append(renderer.domElement);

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
		const {
			turn,
			up = 0.08,
			far = 3.9,
			at = [0, 0.68, 0.14],
			fov = 26,
			scale: by = high,
		} = view;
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
