/** Two figures on a floor, and a spell between them: where spells are tried out, looked at and tested. */
import {
	CapsuleGeometry,
	Color,
	DirectionalLight,
	Group,
	HemisphereLight,
	Mesh,
	MeshLambertMaterial,
	PCFShadowMap,
	PerspectiveCamera,
	PlaneGeometry,
	PointLight,
	Scene,
	SphereGeometry,
	Vector3,
	WebGLRenderer,
} from "three";
import type { V } from "../../src/algorithms/vector";
import type { Spell } from "../../src/spells/kit/spell";
import type { SpellName } from "../../src/spells/plans";
import { spells } from "../play/spells";

const hours = {
	day: { sky: [0.72, 0.76, 0.8], behind: "#9aa7b0", sun: 2.4, round: 1.5 },
	night: { sky: [0.34, 0.38, 0.47], behind: "#1b222c", sun: 0.35, round: 0.4 },
} as const;
export type BenchHour = keyof typeof hours;
export type Asked = {
	name: SpellName;
	values?: Readonly<Record<string, number | string>>;
	seed?: number;
	/** Cast at nothing: held up. */
	held?: boolean;
};
/** Where the one who casts has a hand, and the other the breast; and half as far apart as they stand. */
const APART = 1.6;
const FROM: V = [-APART + 0.42, 1.24, 0.06];
const TO: V = [APART - 0.14, 1.12, 0.06];

export function createBench(canvas: HTMLCanvasElement) {
	const renderer = new WebGLRenderer({ canvas, antialias: true });
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = PCFShadowMap;
	const scene = new Scene();
	const camera = new PerspectiveCamera(30, 16 / 9, 0.05, 60);
	const [sun, round] = [new DirectionalLight(), new HemisphereLight()];
	sun.position.set(-3, 6, 4);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
	/** The light of the spell itself on all that three.js lights. */
	const lamp = new PointLight();
	const floor = new Mesh(
		new PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
		new MeshLambertMaterial({ color: "#8d8a84" }),
	);
	floor.receiveShadow = true;
	const figure = (x: number, colour: string) => {
		const own = new Group();
		const material = new MeshLambertMaterial({ color: colour });
		const put = (shape: CapsuleGeometry | SphereGeometry, y: number) => {
			const mesh = new Mesh(shape, material);
			mesh.position.y = y;
			mesh.castShadow = mesh.receiveShadow = true;
			own.add(mesh);
		};
		put(new CapsuleGeometry(0.19, 0.98, 8, 24), 0.72);
		put(new SphereGeometry(0.125, 24, 16), 1.6);
		own.position.x = x;
		return own;
	};
	scene.add(sun, round, lamp, floor);
	scene.add(figure(-APART, "#6d7a8c"), figure(APART, "#a08a74"));
	let own: Spell | undefined;
	let hour: BenchHour = "night";
	const gone = () => {
		own?.dispose();
		own = undefined;
	};
	const bench = {
		renderer,
		/** Another spell in place of the one before; it gives how long it takes. */
		cast({ name, values = {}, seed = 0, held }: Asked) {
			gone();
			const { sky } = hours[hour];
			const to = held ? undefined : TO;
			own = spells[name].make({ from: FROM, to, sky, seed, ...values });
			scene.add(own.object);
			const { leaves, lands, ends } = own;
			return { leaves, lands, ends };
		},
		gone,
		at(one: BenchHour) {
			hour = one;
			const { behind, sun: much, round: about } = hours[one];
			scene.background = new Color(behind);
			sun.intensity = much;
			round.intensity = about;
		},
		size(width: number, height: number, pixels = 1) {
			renderer.setPixelRatio(pixels);
			renderer.setSize(width, height, false);
			camera.aspect = width / height;
			camera.updateProjectionMatrix();
		},
		/** From how far round it is looked at, in radians. */
		look(turn = 0, far = 7.4) {
			const to = new Vector3(0, 1.05, 0);
			camera.position
				.set(Math.sin(turn) * far, 0.45, Math.cos(turn) * far)
				.add(to);
			camera.lookAt(to);
		},
		/** The picture so many seconds after it began. */
		draw(second: number) {
			own?.set(second);
			const { at, colour } = own?.light(second) ?? {
				at: FROM,
				colour: [0, 0, 0] as V,
			};
			const most = Math.max(...colour, 1e-6);
			lamp.position.set(at[0], at[1], at[2]);
			lamp.color.setRGB(colour[0] / most, colour[1] / most, colour[2] / most);
			lamp.intensity = own && most > 1e-3 ? 9 * most : 0;
			renderer.render(scene, camera);
		},
	};
	bench.at("night");
	bench.look();
	return bench;
}
