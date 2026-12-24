import { afterAll, beforeAll, expect, test } from "bun:test";
import {
	Mesh,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	Texture,
	Vector4,
	WebGLRenderer,
} from "three";
import { createSceneryClock } from "../src/parts/climate/clock";
import type { SceneryTime } from "../src/parts/climate/choice";
import { waterKinds } from "../src/parts/waters";
import { REPEAT } from "../src/parts/waters/kinds";
import { createOpenWater } from "../src/parts/waters/open";
import { createSceneWaters } from "../src/parts/waters/three";
import { standIn } from "./stand-ins";

let page: ReturnType<typeof standIn>;
let renderer: WebGLRenderer;
beforeAll(() => {
	page = standIn();
	renderer = new WebGLRenderer({ canvas: document.createElement("canvas") });
});
afterAll(() => {
	renderer.dispose();
	page.restore();
});

const card = () => page.cards[0]!;
function light(time: SceneryTime) {
	const clock = createSceneryClock(() => new Date(2026, 5, 15, 12));
	clock.environment({ time, season: "summer", weather: "clear" });
	return clock.frame(0, 0, true, false);
}

test("the water moves only for what is near enough to see, and its pictures are given to the materials", () => {
	const waters = createSceneWaters(renderer);
	const uniforms = waters.uniforms(waterKinds.bay);
	expect(waters.uniforms(waterKinds.bay)).toBe(uniforms);
	card().draws.length = 0;
	waters.move(waterKinds.bay, 1, Number.POSITIVE_INFINITY);
	expect(card().draws).toHaveLength(0);
	expect(Object.values(uniforms).every(({ value }) => !value)).toBe(true);
	waters.move(waterKinds.bay, 2);
	expect(card().draws.length).toBeGreaterThan(0);
	const given = Object.values(uniforms).map(({ value }) => value);
	expect(given.some(Boolean)).toBe(true);
	// Each picture is wrapped once, however often the water moves.
	const seen = new Set<unknown>();
	const moved = (from: number) => {
		for (let seconds = from; seconds < from + 10; seconds++) {
			waters.move(waterKinds.bay, seconds);
			for (const { value } of Object.values(uniforms)) seen.add(value);
		}
		return seen.size;
	};
	expect(moved(13)).toBe(moved(3));
	waters.dispose();
});

test("open water counts its places from the noise's tile, and takes the day's light", () => {
	const water = createOpenWater(renderer, {}, new Texture());
	const own = water.materials.sea.uniforms;
	const near = { sea: 0, river: Number.POSITIVE_INFINITY };
	const base = [3 * REPEAT + 12, -REPEAT + 5] as const;
	water.update(base, [1, 2, 3], 7, light("day"), near);
	expect(own.uNoiseTile!.value.toArray()).toEqual([3, -1]);
	expect(own.uOrigin!.value.toArray()).toEqual([12, 5]);
	expect(own.uCam!.value.toArray()).toEqual([13, 2, 8]);
	expect(own.uTime!.value).toBe(7);
	const sun = own.uWaterSun!.value.length();
	water.update(base, [1, 2, 3], 8, light("night"), near);
	expect(own.uWaterSun!.value.length()).toBeLessThan(sun);
	water.dispose();
});

test("the sea round a finer piece of it leaves a hole there, and the river lies over the sea thinning out", () => {
	const before = card().alive.Program.size;
	const water = createOpenWater(renderer, {}, new Texture());
	const hole = { value: new Vector4(-1, -1, 1, 1) };
	const round = water.seaRound(hole);
	expect(round.uniforms.uHole).toBe(hole);
	expect(round.defines).toHaveProperty("HOLED");
	expect(water.materials.sea.defines).not.toHaveProperty("HOLED");
	expect(water.materials.river.transparent).toBe(true);
	water.update([0, 0], [0, 5, 0], 1, light("day"), { sea: 0, river: 0 });
	const shape = new PlaneGeometry();
	const scene = new Scene();
	for (const material of [water.materials.river, round])
		scene.add(new Mesh(shape, material));
	card().draws.length = 0;
	renderer.render(scene, new PerspectiveCamera());
	expect(card().draws.length).toBeGreaterThan(0);
	water.dispose();
	shape.dispose();
	expect(card().alive.Program.size).toBe(before);
});
