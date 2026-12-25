import {
	Scene,
	PerspectiveCamera,
	DirectionalLight,
	HemisphereLight,
	Vector3,
	Color,
} from "three";
import type { Film } from "../../film/types";
import { cast } from "../../film/cast";
import { carriage } from "./carriage";
import { reflection } from "./reflection";
import { coast } from "./coast";
import { motion } from "./motion";

function shot(strength: number): Film {
	return {
		duration: 15,
		fps: 30,
		size: [1920, 1080],
		seed: 3209,
		async create({ renderer, width, height, seed }) {
			const player = await cast();
			const passenger = player({
				seed,
				sex: -1,
				age: 18,
				blend: "eastAsian",
				hair: {
					kind: "bob",
					hat: "none",
					full: 0.48,
					part: 0.38,
					grey: 0,
					bald: "none",
				},
				look: { hair: "black", iris: "darkBrown", beard: "none" },
				wear: {
					top: "turtleneck",
					topColour: "#b75439",
					over: "none",
					pattern: "plain",
					glasses: "none",
					necklace: "none",
					earrings: "none",
					slung: "none",
					watch: "none",
					bottom: "straight",
					bottomColour: "#3c3941",
					bottomPattern: "plain",
				},
			});
			const scene = new Scene();
			scene.background = new Color(0x4b3544);
			const camera = new PerspectiveCamera(33, width / height, 0.015, 140);
			const train = carriage(),
				sea = coast(seed);
			const glass = reflection(width, height, strength);
			const sunset = new DirectionalLight(0xffbc77, 2.4);
			sunset.position.set(2, 0.68, -1.4);
			const fill = new DirectionalLight(0xffddc4, 1.2);
			fill.position.set(-0.8, 0.55, 1);
			scene.add(
				train.inside,
				passenger.actor.object,
				train.wall,
				glass.pane,
				sea.outside,
				sunset,
				fill,
				new HemisphereLight(0xfff2e2, 0xbf8f84, 1.5),
			);
			const window = new Vector3(3.7, 1.34, 2.53);
			let pose = motion(0);
			return {
				draw({ time }) {
					pose = motion(time);
					const { push: p, turn, smile, sway, sun } = pose;
					camera.position.set(
						-0.69 + 0.41 * p,
						1.18 + 0.04 * p + sway,
						1.09 - 0.34 * p,
					);
					camera.lookAt(0.212 - 0.152 * p, 1.127 + 0.089 * p + sway * 0.45, 0);
					passenger.pose(
						{
							at: [0, 0.36],
							yaw: 0,
							sits: {
								on: "seat",
								kind: "chair",
								high: 0.44,
								back: 0.36,
								how: 1,
								draws: 0,
								drawn: 0,
							},
							looks: { before: "outside", at: "lens", how: turn },
							feels: { before: "calm", mood: "glad", how: smile },
						},
						time,
						{ outside: window, lens: camera.position },
					);
					sunset.intensity = 2.48 * sun;
					sea.draw(time);
					train.wall.visible = sea.outside.visible = false;
					glass.draw(renderer, scene, camera);
					train.wall.visible = sea.outside.visible = true;
					renderer.render(scene, camera);
				},
				inspect() {
					return {
						source: "works/autumn-train/motion.ts",
						declared: { ...pose, reflection: strength },
						measured: {
							camera: camera.position.toArray(),
							passenger: passenger.face(camera),
						},
					};
				},
				dispose() {
					passenger.actor.dispose();
					train.dispose();
					glass.dispose();
					sea.dispose();
				},
			};
		},
	};
}
export const takes = { off: shot(0), soft: shot(0.2), strong: shot(0.6) };
export default takes.soft;
