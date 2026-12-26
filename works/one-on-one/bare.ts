/** The same fight on a bare floor, at its own speed and from one side: to work on the movements. */
import {
	type Camera,
	Color,
	DirectionalLight,
	HemisphereLight,
	Mesh,
	MeshLambertMaterial,
	OrthographicCamera,
	PlaneGeometry,
	Scene,
} from "three";
import { people } from "../../film/people";
import type { Film } from "../../film/types";
import { ash, bo } from "./cast";
import { exchange, LONG } from "./exchange";
import { castFighters } from "./fighter";

function bare(from: "side" | "front" | "above"): Film {
	return {
		duration: LONG,
		fps: 30,
		size: [960, 540],
		seed: 1,
		async create({ renderer, width, height }) {
			const cast = castFighters(await people());
			const [a, b] = [cast(ash), cast(bo)];
			const fight = exchange(a.built, b.built);
			const scene = new Scene();
			scene.background = new Color(0xdfe5e4);
			const sun = new DirectionalLight(0xffffff, Math.PI);
			sun.position.set(-2, 5, 3);
			sun.castShadow = true;
			sun.shadow.mapSize.set(2048, 2048);
			Object.assign(sun.shadow.camera, {
				left: -3,
				right: 3,
				top: 3,
				bottom: -3,
				far: 12,
			});
			sun.shadow.normalBias = 0.01;
			const floor = new Mesh(
				new PlaneGeometry(12, 12).rotateX(-Math.PI / 2),
				new MeshLambertMaterial({ color: 0xb9b8a2 }),
			);
			floor.receiveShadow = true;
			scene.add(
				sun,
				new HemisphereLight(0xffffff, 0x999988, 1.2),
				floor,
				a.object,
				b.object,
			);
			renderer.shadowMap.enabled = true;
			const high = 2.15;
			const across = (high * width) / height / 2;
			const camera: Camera = new OrthographicCamera(
				-across,
				across,
				high / 2,
				-high / 2,
				0.1,
				30,
			);
			const [x, y, z] = {
				side: [0.1, 1, 8],
				front: [8, 1, 0],
				above: [0.1, 9, 0.01],
			}[from] as [number, number, number];
			camera.position.set(x, y, z);
			camera.lookAt(from === "front" ? 0 : 0.1, from === "above" ? 0 : 0.92, 0);
			let state = {};
			return {
				draw({ time }) {
					const now = fight.at(time);
					a.stand(now.ash);
					b.stand(now.bo);
					renderer.render(scene, camera);
					state = { misses: { ash: now.ash.misses, bo: now.bo.misses } };
				},
				inspect: () => state,
				dispose() {
					a.dispose();
					b.dispose();
				},
			};
		},
	};
}
export const takes = {
	side: bare("side"),
	front: bare("front"),
	above: bare("above"),
};
export default takes.side;
