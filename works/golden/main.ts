/** 「呼んだ？」 歩調を緩め、声のした方を向いて首を傾げる。 */
import * as THREE from "three";
import { createFilmAnimal, loadAnimalBank } from "../../film/animals";
import type { Film } from "../../film/types";
import { path } from "./path";
import { comparison } from "./comparison";
import { called } from "./action";
import { trajectory } from "../../film/animation";

const ease = THREE.MathUtils.smoothstep;
const azimuth = trajectory([
	[0, -1.635, 0.08],
	[1.75, -1.38, 0.19],
	[3.75, -0.726, 0.221],
	[5.38, -0.463, 0.048],
	[7, -0.422, 0.01],
]);

function inThePark(take: "original" | "prance" | "moods"): Film {
	const prancing = take === "prance";
	return {
		duration: 7,
		fps: 60,
		size: [1920, 1080],
		seed: 12,
		async create({ renderer, width, height, seed }) {
			const scene = new THREE.Scene();
			scene.background = new THREE.Color("#9fbcbc");
			scene.fog = new THREE.Fog("#a7c1b7", 2.38, 8.9);
			const camera = new THREE.PerspectiveCamera(28, width / height, 0.02, 30);
			const dog = createFilmAnimal(await loadAnimalBank(), {
				species: "golden",
				seed,
				sex: 0.6,
			});
			const act = called(dog.animal, prancing);
			const ground = path(scene, seed);
			const key = new THREE.DirectionalLight("#fff0d5", 2.35);
			key.castShadow = true;
			key.shadow.mapSize.set(2048, 2048);
			Object.assign(key.shadow.camera, {
				left: -1.5,
				right: 1.5,
				top: 1.5,
				bottom: -1.5,
				near: 0.1,
				far: 10,
			});
			key.shadow.camera.updateProjectionMatrix();
			key.shadow.normalBias = 0.003;
			key.shadow.radius = 4;
			const back = new THREE.DirectionalLight("#ffeed1", 1.0);
			back.position.set(1, 1, -1);
			const shadow = renderer.shadowMap.enabled;
			renderer.shadowMap.enabled = true;
			scene.add(
				dog.object,
				key,
				key.target,
				back,
				new THREE.HemisphereLight("#fff8f0", "#c7b3a4", 1.89),
			);
			const lightAt = (z: number) => {
				ground.update(dog.standing());
				key.position.set(-2, 3.5, 2 + z);
				key.target.position.z = z;
			};
			const panels =
				take === "moods"
					? comparison(renderer, width, height, scene, camera, dog, lightAt)
					: undefined;
			return {
				canvas: panels?.canvas,
				draw(moment) {
					if (panels) return panels.draw(moment);
					const { time } = moment;
					const { frame, z, blink, gaze } = act(time);
					dog.poseAt(frame, [0, 0, z], 0, 0, blink, gaze);
					lightAt(z);
					const near = ease(time, 3.49, 5.52);
					const lead = ease(time, 0, 3.73);
					const angle = azimuth(time);
					const d = 2.26 - 0.93 * near - 0.233 * ease(time, 3.93, 7);
					const x = -0.082 * near;
					const y = 0.385 + 0.271 * near + (prancing ? 0.03 : 0);
					const target = z + 0.259 - 0.036 * lead + 0.485 * near;
					camera.position.set(
						x + d * Math.sin(angle),
						0.526 + 0.24 * near,
						target + d * Math.cos(angle),
					);
					camera.lookAt(x, y, target);
					renderer.render(scene, camera);
				},
				dispose() {
					dog.dispose();
					key.shadow.dispose();
					ground.dispose();
					renderer.shadowMap.enabled = shadow;
				},
			};
		},
	};
}
export default inThePark("original");
export const takes = { prance: inThePark("prance"), moods: inThePark("moods") };
