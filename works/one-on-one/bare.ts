/** The same fight on a bare floor, at its own speed: from one side, or for near.ts their four hands or feet. To work on the movements. */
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
	Vector3,
} from "three";
import { people } from "../../film/people";
import type { Film } from "../../film/types";
import { ash, bo } from "./cast";
import { exchange, LONG } from "./exchange";
import { castFighters } from "../../film/fighting/body";

export function bare(from: "side" | "front" | "above" | "hand" | "foot"): Film {
	const close = from === "hand" || from === "foot";
	return {
		duration: LONG,
		fps: 30,
		size: close ? [960, 960] : [960, 540],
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
				hand: [0, 1, 8],
				foot: [0, 1, 8],
			}[from] as [number, number, number];
			camera.position.set(x, y, z);
			camera.lookAt(from === "front" ? 0 : 0.1, from === "above" ? 0 : 0.92, 0);
			/** Ash's left and right one, and Bo's under them. */
			const near = new OrthographicCamera(-0.2, 0.2, 0.2, -0.2, 0.1, 30);
			function nearby(limb: "hand" | "foot", now: ReturnType<typeof fight.at>) {
				renderer.setScissorTest(true);
				for (const [i, { bones, root }] of [now.ash, now.bo].entries())
					for (const [k, side] of (["left", "right"] as const).entries()) {
						const at = bones.at(`${side}_${limb}`).applyMatrix4(root);
						// (From wherever nothing is before it: away from the middle of its own body.)
						const out = at.clone().sub(bones.at("hips").applyMatrix4(root));
						const way = new Vector3(0, 0, Math.sign(out.z) || 1);
						near.position
							.copy(at)
							.addScaledVector(way, 1)
							.setY(at.y + 0.25);
						near.near = 0.75;
						near.updateProjectionMatrix();
						near.lookAt(at);
						const [w, h] = [width / 2, height / 2];
						renderer.setViewport(k * w, (1 - i) * h, w, h);
						renderer.setScissor(k * w, (1 - i) * h, w, h);
						renderer.render(scene, near);
					}
			}
			let state = {};
			return {
				draw({ time }) {
					const now = fight.at(time);
					a.stand(now.ash);
					b.stand(now.bo);
					if (close) nearby(from, now);
					else renderer.render(scene, camera);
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
