/** 黒板に、チョークで1画ずつ書いていく。途中から寄り、粉とかすれが見える近さで終わる。 */
import {
	DirectionalLight,
	Group,
	HemisphereLight,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	Vector3,
} from "three";
import type { Film } from "../../../film/types";
import { onStage } from "../../../src/props/made";
import { drawnBy } from "../../../src/props/made-drawn";
import { board } from "../../../src/things/board";

/** Until all of it is written, in seconds; then the camera is near, and stays there. */
const [WRITTEN, DURATION] = [6.5, 8];
/** Where the camera is and what it looks at, over the floor: all of the board, and then one letter. */
const far = { eye: new Vector3(0.7, 1.35, 3.9), to: new Vector3(0, 1.12, 0) };
const near = {
	eye: new Vector3(0.42, 1.2, 0.5),
	to: new Vector3(0.3, 1.25, 0),
};
const eased = (t: number) => t * t * (3 - 2 * t);

export default {
	duration: DURATION,
	fps: 30,
	size: [1920, 1080],
	seed: 26,
	async create({ renderer, width, height }) {
		const scene = new Scene();
		const camera = new PerspectiveCamera(32, width / height, 0.01, 30);
		const sun = new DirectionalLight(0xffebd4, 2.4);
		sun.position.set(-1.6, 3, 2.6);
		const slate = drawnBy(onStage(board))({
			words: "{{今日のことば}}\n雨の日には、[[雨の音]]を聞く。",
			hand: "quick",
			letters: 0.13,
			from: "middle",
			wide: 2.2,
			face: 1,
		});
		await slate.ready;
		// (Its front is at -z, as that of a prop is to whoever carries it; and it is placed by what it is in.)
		const placed = new Group().add(slate.object);
		placed.rotation.y = Math.PI;
		placed.position.y = slate.lies;
		const floor = new Mesh(
			new PlaneGeometry(12, 12),
			new MeshStandardMaterial({ color: 0x8b8378 }),
		);
		floor.rotation.x = -Math.PI / 2;
		const wall = new Mesh(floor.geometry, floor.material);
		wall.position.z = -1.2;
		scene.add(floor, wall, placed, sun);
		scene.add(new HemisphereLight(0xfff6ee, 0x837b75, 1.2));
		const looked = new Vector3();
		return {
			draw({ time }) {
				slate.writes?.(Math.min(1, time / WRITTEN));
				const p = eased(Math.min(1, Math.max(0, (time - 3) / 4)));
				camera.position.lerpVectors(far.eye, near.eye, p);
				camera.lookAt(looked.lerpVectors(far.to, near.to, p));
				renderer.render(scene, camera);
			},
			dispose() {
				slate.dispose();
				floor.geometry.dispose();
				floor.material.dispose();
			},
		};
	},
} satisfies Film;
