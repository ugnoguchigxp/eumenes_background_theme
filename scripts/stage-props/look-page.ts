/** Draws the modelled props side by side, painted as on a stage (./look.ts). */
import * as THREE from "three";
import { drawnModel } from "../../src/props/modelled";
import type { ModelName } from "../../src/props/modelled/plans";

export type Look = { name: ModelName; asked: Record<string, string> };
/** Degrees round it, and how far its lid is open; what runs by itself has then run three seconds. */
const views = [
	[0, 0],
	[32, 0],
	[180, 0],
	[24, 1],
] as const;
/** Points of one picture. */
const TILE = 480;

async function draw(all: Look[]) {
	const renderer = new THREE.WebGLRenderer({
		antialias: true,
		preserveDrawingBuffer: true,
	});
	renderer.setPixelRatio(2);
	const [wide, high] = [TILE * views.length, TILE * all.length];
	renderer.setSize(wide, high, false);
	renderer.setClearColor("#8b8a80");
	renderer.setScissorTest(true);
	const scene = new THREE.Scene();
	const lamp = new THREE.DirectionalLight("#fff4e2", 3.1);
	scene.add(lamp, lamp.target);
	const camera = new THREE.PerspectiveCamera(20, 1, 0.05, 80);
	for (const [row, { name, asked }] of all.entries()) {
		const drawn = drawnModel(name)(asked);
		await drawn.ready;
		scene.add(drawn.object);
		if (drawn.sparks) scene.add(drawn.sparks.round);
		const far = new THREE.Box3()
			.setFromObject(drawn.object)
			.getSize(new THREE.Vector3())
			.length();
		for (const [column, [turn, open]] of views.entries()) {
			drawn.opens?.set(open);
			drawn.turns?.(open);
			drawn.runs?.(3 * open);
			drawn.object.updateMatrixWorld(true);
			const a = (turn * Math.PI) / 180;
			// (As high above it as those who watch are.)
			camera.position
				.set(Math.sin(a), 0.22, Math.cos(a))
				.multiplyScalar(far * 3);
			if (drawn.turns && open) {
				const bounds = new THREE.Box3().setFromObject(drawn.object);
				const centre = bounds.getCenter(new THREE.Vector3());
				camera.position
					.setLength(bounds.getSize(new THREE.Vector3()).length() * 3)
					.add(centre);
				camera.lookAt(centre);
			} else camera.lookAt(0, 0, 0);
			lamp.position.set(Math.sin(a - 0.7), 1.1, Math.cos(a - 0.7));
			const at = [column * TILE, (all.length - 1 - row) * TILE] as const;
			renderer.setViewport(...at, TILE, TILE);
			renderer.setScissor(...at, TILE, TILE);
			renderer.render(scene, camera);
		}
		drawn.object.removeFromParent();
		drawn.sparks?.round.removeFromParent();
		drawn.dispose();
	}
	return renderer.domElement.toDataURL("image/webp", 0.85);
}
(window as unknown as { draw: typeof draw }).draw = draw;
