import {
	MathUtils,
	type WebGLRenderer,
	type Scene,
	type PerspectiveCamera,
} from "three";
import type { FilmAnimal } from "../../film/animals";
import type { Shot } from "../../film/types";
import { buildMoodMotion, moodLabels, moods } from "../../scripts/animals/mood";

/** Shoot all four on the same path through the same lens. The dog and
 * the five contact shadows are re-posed before each quadrant is drawn. */
export function comparison(
	renderer: WebGLRenderer,
	width: number,
	height: number,
	scene: Scene,
	camera: PerspectiveCamera,
	dog: FilmAnimal,
	lightAt: (z: number) => void,
): Pick<Shot, "canvas" | "draw"> {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const c = canvas.getContext("2d")!;
	const w = width / 2,
		h = height / 2;
	renderer.setSize(w, h, false);
	const clips = moods.map((m) => buildMoodMotion(dog.animal, m));
	const colors = ["#98511f", "#92433a", "#425a6a", "#3a6656"];
	return {
		canvas,
		draw({ time }) {
			const angle = -1.44 + 0.73 * MathUtils.smoothstep(time, 1.5, 6.69);
			for (const [i, clip] of clips.entries()) {
				const z = -1.22 + clip.speed * (time - 3.5);
				const t = time + clip.seconds * [0.15, 0.29, 0.08, 0.32][i]!;
				const lids = [0.06, 0.031, 0.09, 0.05][i]!;
				const blink = Math.max(
					0,
					1 - Math.abs(time - 1.89 - i * 0.47) / 0.099,
					1 - Math.abs(time - 5.86 + i * 0.25) / 0.104,
				);
				dog.poseAt(clip.at(t), [0, 0, z], 0, 0, lids + (1 - lids) * blink);
				lightAt(z);
				camera.position.set(
					2.38 * Math.sin(angle),
					0.538,
					z + 0.232 + 2.38 * Math.cos(angle),
				);
				camera.lookAt(0, 0.415, z + 0.232);
				renderer.render(scene, camera);
				c.save();
				c.translate((i % 2) * w, Math.floor(i / 2) * h);
				c.drawImage(renderer.domElement, 0, 0, w, h);
				c.scale(w / 960, h / 540);
				c.fillStyle = "#fcf9efe8";
				c.beginPath();
				c.roundRect(26, 22, 238, 57, 12);
				c.fill();
				c.fillStyle = colors[i]!;
				c.font = 'bold 28px "Hiragino Sans",sans-serif';
				c.textBaseline = "middle";
				c.fillText(moodLabels[clip.name], 46, 52);
				c.restore();
			}
			c.fillStyle = "#fffaf0";
			c.fillRect(w - 2, 0, 4, height);
			c.fillRect(0, h - 2, width, 4);
		},
	};
}
