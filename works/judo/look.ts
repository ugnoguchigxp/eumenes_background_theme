/** The throws on a bare floor and at their own speed, seen from four sides at once: to work on the movements. */
import {
	Color,
	DirectionalLight,
	HemisphereLight,
	Mesh,
	MeshLambertMaterial,
	OrthographicCamera,
	PlaneGeometry,
	Scene,
} from "three";
import { castFighters } from "../../film/fighting/body";
import { people } from "../../film/people";
import type { Film } from "../../film/types";
import { thrower, thrown } from "./cast";
import { kaeshi } from "./kaeshi";
import { kouchi } from "./kouchi";
import { osoto } from "./osoto";
import { paired, type Throw } from "./pair";
import { seoi } from "./seoi";
import { tomoe } from "./tomoe";

/** From the side that white's right is on, from the other one, from behind blue, and from above. */
const SIDES = [
	[0, 1, 8],
	[0, 1, -8],
	[8, 1, 0],
	[0, 9, 0.01],
] as const;
/** `middle`: metres along the line that is seen; `wide`: how many times as much of it. */
const look = (one: Throw, middle = 0, wide = 1): Film => ({
	duration: one.long,
	fps: 60,
	size: [1280, 960],
	seed: 1,
	async create({ renderer, width, height }) {
		const cast = castFighters(await people());
		const [white, blue] = [cast(thrower), cast(thrown)];
		const both = paired(white.built, blue.built, one);
		const scene = new Scene();
		scene.background = new Color(0xdfe5e4);
		const sun = new DirectionalLight(0xffffff, Math.PI);
		sun.position.set(-2, 6, 1);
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
			new MeshLambertMaterial({ color: 0x9a9a78 }),
		);
		floor.receiveShadow = true;
		scene.add(
			sun,
			new HemisphereLight(0xffffff, 0x999988, 1.4),
			floor,
			white.object,
			blue.object,
		);
		renderer.shadowMap.enabled = true;
		const camera = new OrthographicCamera(
			-1.333 * wide,
			1.333 * wide,
			wide,
			-wide,
			0.1,
			30,
		);
		return {
			draw({ time }) {
				const now = both.at(time);
				white.stand(now.white);
				blue.stand(now.blue);
				renderer.setScissorTest(true);
				for (const [i, [x, y, z]] of SIDES.entries()) {
					const [w, h] = [width / 2, height / 2];
					const box = [(i % 2) * w, (i < 2 ? 1 : 0) * h, w, h] as const;
					renderer.setViewport(...box);
					renderer.setScissor(...box);
					camera.position.set(x + middle, y, z);
					camera.lookAt(middle, y > 5 ? 0 : 0.92 * wide, 0);
					renderer.render(scene, camera);
				}
			},
			dispose() {
				white.dispose();
				blue.dispose();
			},
		};
	},
});
export const takes = {
	kouchi: look(kouchi),
	osoto: look(osoto),
	seoi: look(seoi),
	tomoe: look(tomoe, -1, 1.35),
	kaeshi: look(kaeshi, -1, 1.35),
};
export default takes.kouchi;
