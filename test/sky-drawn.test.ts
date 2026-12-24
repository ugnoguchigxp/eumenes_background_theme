import { afterAll, beforeAll, expect, test } from "bun:test";
import {
	Matrix4,
	PerspectiveCamera,
	Scene,
	ShaderMaterial,
	Texture,
	WebGLRenderer,
	WebGLRenderTarget,
} from "three";
import { createSceneryClock } from "../src/parts/climate/clock";
import type { SceneryTime } from "../src/parts/climate/choice";
import type { SkyView } from "../src/parts/clouds/sky";
import { createHalfSky } from "../src/parts/sky/half";
import { createSceneSky, createSceneStars } from "../src/parts/sky/three";
import { standIn } from "./stand-ins";

let page: ReturnType<typeof standIn>;
let renderer: WebGLRenderer;
beforeAll(() => {
	page = standIn();
	const canvas = document.createElement("canvas");
	renderer = new WebGLRenderer({ canvas });
	renderer.setSize(321, 181, false);
});
afterAll(() => {
	renderer.dispose();
	page.restore();
});

const card = () => page.cards[0]!;
function light(time: SceneryTime) {
	const clock = createSceneryClock(() => new Date(2026, 11, 15, 12));
	clock.environment({ time, season: "winter", weather: "clear" });
	return clock.frame(0, 0, true, false);
}
const view = (time: SceneryTime): SkyView => ({
	light: light(time),
	ray: new Matrix4(),
	eye: [0, 20, 0],
	seed: 1,
	clock: 5,
	still: true,
});

test("the sky's values follow the hour, and its pictures are made anew only when they must be", () => {
	const sky = createSceneSky(renderer);
	sky.update(light("day").sky);
	const read = () =>
		Object.values(sky.uniforms).map(({ value }) => JSON.stringify(value));
	const day = read();
	card().draws.length = 0;
	sky.update(light("day").sky);
	expect(card().draws).toHaveLength(0);
	sky.update(light("night").sky);
	expect(card().draws.length).toBeGreaterThan(0);
	expect(read()).not.toEqual(day);
	expect(sky.map.uSkyMap.value).toBeInstanceOf(Texture);
	sky.dispose();
});

test("stars show by night and not by day, sized by the height of the picture they are drawn into", () => {
	const stars = createSceneStars();
	stars.update(light("day").sky, 1, true);
	expect(stars.mesh.visible).toBe(false);
	stars.update(light("night").sky, 1, true);
	expect(stars.mesh.visible).toBe(true);
	expect(stars.mesh.geometry.drawRange.count).toBeGreaterThan(0);
	const material = stars.mesh.material as ShaderMaterial;
	const size = () => material.uniforms.uStarSize!.value as number;
	const world = new Scene().add(stars.mesh);
	const camera = new PerspectiveCamera();
	renderer.render(world, camera);
	expect(size()).toBeCloseTo(181 / 1080);
	const target = new WebGLRenderTarget(640, 540);
	renderer.setRenderTarget(target);
	renderer.render(world, camera);
	expect(size()).toBeCloseTo(0.5);
	renderer.setRenderTarget(null);
	target.dispose();
	stars.dispose();
});

test("the sky is worked out at half the picture's size and drawn over it at full", () => {
	const material = new ShaderMaterial({
		fragmentShader:
			"uniform sampler2D uClouds;\nvoid main() { gl_FragColor = vec4(1.0); }",
	});
	const sky = createHalfSky(renderer, createSceneSky(renderer), material);
	expect(material.depthWrite).toBe(false);
	expect(material.uniforms.uClouds).toBeDefined();
	sky.render(view("night"));
	const image = sky.picture.image as { width: number; height: number };
	expect([image.width, image.height]).toEqual([161, 91]);
	expect(renderer.getRenderTarget()).toBeNull();
	const world = new Scene().add(...sky.meshes);
	const camera = new PerspectiveCamera();
	const shown = () => {
		card().draws.length = 0;
		renderer.render(world, camera);
		return card()
			.draws.find((d) => d.program.uniforms.has("uSize"))!
			.program.uniforms.get("uSize");
	};
	expect(shown()).toEqual([321, 181]);
	const target = new WebGLRenderTarget(200, 100);
	renderer.setRenderTarget(target);
	expect(shown()).toEqual([200, 100]);
	renderer.setRenderTarget(null);
	card().draws.length = 0;
	sky.renderSea(view("day"), {
		top: 300,
		deep: 100,
		small: 8,
		clear: [0, 0, 100, 400],
		land: target.texture as never,
	});
	expect(card().draws.length).toBeGreaterThan(0);
	expect(sky.cloudSea).not.toBeNull();
	target.dispose();
	sky.dispose();
});
