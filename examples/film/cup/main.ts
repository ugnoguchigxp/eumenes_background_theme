import {
	DirectionalLight,
	HemisphereLight,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
} from "three";
import type { Film } from "../../../film/types";
import { mug } from "../../../src/things/mug";
import { onStage } from "../../../src/props/made";
import { drawnBy } from "../../../src/props/made-drawn";

export default {
	duration: 3,
	fps: 30,
	size: [1920, 1080],
	seed: 12,
	async create({ renderer, width, height }) {
		const scene = new Scene();
		const camera = new PerspectiveCamera(34, width / height, 0.01, 10);
		const sun = new DirectionalLight(0xffebd4, 2.6);
		sun.position.set(-1.6, 2, 0.6);
		sun.castShadow = true;
		Object.assign(sun.shadow.camera, {
			left: -0.18,
			right: 0.18,
			top: 0.18,
			bottom: -0.18,
		});
		sun.shadow.camera.updateProjectionMatrix();
		sun.shadow.normalBias = 0.0005;
		const shadows = renderer.shadowMap.enabled;
		renderer.shadowMap.enabled = true;
		const cup = drawnBy(onStage(mug, { hand: "one" }))({
			drink: "coffee",
			stuff: "stoneware",
		});
		await cup.ready;
		cup.turns?.(1);
		const table = new Mesh(
			new PlaneGeometry(8, 8),
			new MeshStandardMaterial({ color: 0x687f85 }),
		);
		table.rotation.x = -Math.PI / 2;
		table.position.y = -cup.lies;
		table.receiveShadow = true;
		scene.add(
			table,
			cup.object,
			sun,
			new HemisphereLight(0xfff6ee, 0x837b75, 1.2),
		);
		return {
			draw({ time: t }) {
				const p = (1 - Math.cos((Math.PI * t) / 3)) / 2;
				camera.position.set(0.11 - 0.19 * p, 0.13 + 0.05 * p, 0.3 - 0.14 * p);
				camera.lookAt(-0.015, 0.012 * p, 0);
				renderer.render(scene, camera);
			},
			dispose() {
				cup.dispose();
				table.geometry.dispose();
				table.material.dispose();
				sun.shadow.dispose();
				renderer.shadowMap.enabled = shadows;
			},
		};
	},
} satisfies Film;
