import { atmosphere, inputsOf } from "../src/parts/climate/atmosphere";
import {
	defaultSceneryChoice,
	type SceneryChoice,
} from "../src/parts/climate/choice";
import { closeTreeStock } from "../src/parts/trees/stock";
import { createMont, defaultMontChoice } from "../src/themes/mont";
import { overTheBay } from "../src/themes/mont/light";
import { loadIsland, loadMore } from "../src/themes/mont/load";
import { montTrees } from "../src/themes/mont/planting";
import { createMontRenderer, createMontScene } from "../src/themes/mont/scene";
import { visitorsWay } from "../src/themes/mont/way";
import { createWalker } from "../src/parts/walking/walker";

type Spot = [number, number, number];
/**
 * A picture of the island: from `eye` towards `to`, in metres: x east, y up, z south; or as one sees it who is `walked` metres
 * on, whose head is turned by `turn` radians to the right.
 */
type Asked = {
	eye?: Spot;
	to?: Spot;
	walked?: number;
	turn?: number;
	size?: [number, number];
	choice?: Partial<SceneryChoice>;
	/** Of June 2026: on the 15th the moon is new. */
	day?: number;
	timed?: boolean;
};

/** (Nothing here is left before it is there.) */
const { signal } = new AbortController();
const now = (day = 15) => new Date(2026, 5, day, 12);
/** Another island each time, with a renderer of its own. */
async function raised() {
	const canvas = document.body.appendChild(document.createElement("canvas"));
	const [island, trees] = await Promise.all([
		loadIsland(signal),
		closeTreeStock(montTrees),
	]);
	const renderer = createMontRenderer(canvas);
	renderer.info.autoReset = false;
	const way = visitorsWay(island.route, 3, island.along);
	const scene = createMontScene(renderer, island, trees, 3);
	return { renderer, scene, way, along: island.along };
}
/** The same, with the street and the rooms in it. */
async function whole() {
	const all = await raised();
	for (const name of ["street", "rooms"] as const)
		await all.scene.add(await loadMore(name, signal));
	return all;
}
/** One who stands at `eye` and looks at `to`. */
function standing(eye: Spot, to: Spot) {
	const [dx, dy, dz] = to.map((v, k) => v - eye[k]!) as Spot;
	return {
		eye,
		yaw: Math.atan2(dz, dx),
		pitch: Math.atan2(dy, Math.hypot(dx, dz)),
		roll: 0,
		roadYaw: 0,
		phase: 0,
		bob: 0,
		sway: 0,
		walked: 0,
		velocity: [0, 0, 0] as Spot,
		speed: 0,
	};
}
let scene: ReturnType<typeof whole> | undefined;
/** Until the card has done all it was asked to. */
const settle = (gl: WebGLRenderingContext | WebGL2RenderingContext) =>
	gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

const mont = {
	async picture({
		eye = [0, 0, 0],
		to = [0, 0, 0],
		walked,
		turn = 0,
		size = [1920, 1080],
		choice,
		day,
		timed,
	}: Asked) {
		const { renderer, scene: at, way } = await (scene ??= whole());
		at.resize(...size, 1);
		const light = overTheBay(
			atmosphere(inputsOf(now(day), { ...defaultSceneryChoice, ...choice })),
		);
		const pose =
			walked === undefined
				? standing(eye, to)
				: createWalker(way, walked, "walk").pose(0, true);
		pose.yaw += turn;
		const gl = renderer.getContext();
		for (let k = 0; k < 2; k++) at.draw(pose, 3, light, true);
		renderer.info.reset();
		at.draw(pose, 3, light, true);
		const { calls, triangles } = renderer.info.render;
		const url = renderer.domElement.toDataURL("image/png");
		const took: number[] = [];
		for (let k = 0; timed && k < 14; k++) {
			settle(gl);
			const from = performance.now();
			for (let i = 0; i < 3; i++)
				at.draw(pose, 3 + k / 24, light, false, 1 / 24);
			settle(gl);
			took.push((performance.now() - from) / 3);
			await new Promise((r) => setTimeout(r));
		}
		took.sort((a, b) => a - b);
		return { url, calls, triangles, middle: took[7], error: gl.getError() };
	},
	/**
	 * Goes the whole way: every so many metres how long a picture takes and of how many triangles it is, or how much it is off
	 * from one of all that there is: the share of its picture elements that are clearly different.
	 */
	async tour({
		every,
		from = 0,
		to = Infinity,
		size = [1920, 1080],
		choice,
		beside,
	}: {
		every: number;
		from?: number;
		to?: number;
		size?: readonly [number, number];
		choice?: Partial<SceneryChoice>;
		beside?: boolean;
	}) {
		const { renderer, scene: at, way, along } = await (scene ??= whole());
		at.resize(...size, 1);
		const light = overTheBay(
			atmosphere(inputsOf(now(), { ...defaultSceneryChoice, ...choice })),
		);
		const gl = renderer.getContext();
		const kept = along.seen;
		const every_ = 2 ** along.groups.length - 1;
		const pixels = () => {
			const all = new Uint8Array(size[0] * size[1] * 4);
			gl.readPixels(0, 0, ...size, gl.RGBA, gl.UNSIGNED_BYTE, all);
			return all;
		};
		const found: {
			walked: number;
			took: number;
			triangles: number;
			off: number;
		}[] = [];
		for (
			let walked = from + 1;
			walked < Math.min(to, way.long);
			walked += every
		) {
			const pose = createWalker(way, walked, "walk").pose(0, true);
			at.draw(pose, 3, light, true);
			renderer.info.reset();
			at.draw(pose, 3, light, true);
			const { triangles } = renderer.info.render;
			let off = 0;
			const took: number[] = [];
			if (beside) {
				const ours = pixels();
				along.seen = kept.map(() => every_);
				at.draw(pose, 3, light, true);
				const theirs = pixels();
				along.seen = kept;
				for (let i = 0; i < ours.length; i += 4)
					if (
						Math.abs(ours[i]! - theirs[i]!) +
							Math.abs(ours[i + 1]! - theirs[i + 1]!) +
							Math.abs(ours[i + 2]! - theirs[i + 2]!) >
						24
					)
						off += 4 / ours.length;
			} else
				for (let k = 0; k < 5; k++) {
					settle(gl);
					const from = performance.now();
					for (let i = 0; i < 2; i++)
						at.draw(pose, 3 + k / 24, light, false, 1 / 24);
					settle(gl);
					took.push((performance.now() - from) / 2);
				}
			took.sort((a, b) => a - b);
			found.push({ walked, took: took[2] ?? 0, triangles, off });
			await new Promise((r) => setTimeout(r));
		}
		return { found, error: gl.getError() };
	},
	/** Metres that the way is long. */
	async long() {
		return (await (scene ??= whole())).way.long;
	},
	/** What the card holds while an island is drawn, and once it has been given back. */
	async givenBack() {
		const { renderer, scene: at } = await raised();
		at.resize(320, 180, 1);
		const light = overTheBay(atmosphere(inputsOf(now(), defaultSceneryChoice)));
		at.draw(standing([-46, 8.8, 195], [-30, 50, -10]), 3, light, true);
		const held = { ...renderer.info.memory };
		at.dispose();
		const left = { ...renderer.info.memory };
		renderer.dispose();
		renderer.forceContextLoss();
		renderer.domElement.remove();
		return { held, left };
	},
	choice: defaultMontChoice,
	/** The theme itself, from `start` metres along its way. */
	theme(start?: number) {
		const host = document.body.appendChild(document.createElement("div"));
		host.style.cssText = "position:fixed;inset:0";
		let asked = 0;
		const layer = createMont(host, () => asked++, { seed: 3, start, now });
		return Object.assign(layer, { host, asked: () => asked });
	},
};
declare global {
	interface Window {
		mont: typeof mont;
		/** A theme that goes on from one step of a test to the next, and its clock. */
		montLayer?: ReturnType<typeof mont.theme>;
		montClock?: number;
	}
}
window.mont = mont;
