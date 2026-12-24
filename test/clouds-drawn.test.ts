import { afterAll, beforeAll, expect, test } from "bun:test";
import { Matrix4, Texture, WebGLRenderer } from "three";
import { createSceneryClock } from "../src/parts/climate/clock";
import type { SceneryChoice } from "../src/parts/climate/choice";
import {
	createSkyClouds,
	weatherClouds,
	type CloudSea,
	type SkyView,
} from "../src/parts/clouds/sky";
import { standIn, type Draw } from "./stand-ins";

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

function light(weather: SceneryChoice["weather"]) {
	const clock = createSceneryClock(() => new Date(2026, 5, 15, 12));
	clock.environment({ time: "day", season: "summer", weather });
	return clock.frame(0, 0, true, false);
}
const view = (own: Partial<SkyView> = {}): SkyView => ({
	light: light("clear"),
	ray: new Matrix4(),
	eye: [100, 20, -300],
	seed: 3,
	clock: 12,
	still: true,
	...own,
});
const card = () => page.cards[0]!;
function drawn(by: () => void) {
	card().draws.length = 0;
	by();
	return [...card().draws];
}
const told = (draws: Draw[], name: string) =>
	draws
		.findLast((d) => d.program.inputs.some((one) => one.name === name))
		?.program.uniforms.get(name);

test("under a heavy sky the clouds lie lower and close up, and no cirrus shows over them", () => {
	const clear = weatherClouds(light("clear"));
	const rain = weatherClouds(light("rain"));
	expect(rain.base).toBeLessThan(clear.base);
	expect(rain.top - rain.base).toBeGreaterThan(clear.top - clear.base);
	expect(rain.cover).toBeGreaterThan(clear.cover);
	expect(rain.cirrus).toBeLessThan(clear.cirrus);
});

test("the day's clouds take the day's light, greyer and nearer under rain", () => {
	const clouds = createSkyClouds(renderer);
	const clear = drawn(() => clouds.render(view(), 320, 180));
	const sun = told(clear, "uSunStrength") as number;
	const far = told(clear, "uVisibility") as number;
	const rain = drawn(() =>
		clouds.render(view({ light: light("rain") }), 320, 180),
	);
	expect(clear.length).toBeGreaterThan(0);
	expect(told(rain, "uSunStrength") as number).toBeLessThan(sun);
	expect(told(rain, "uVisibility") as number).toBeLessThan(far);
	clouds.dispose();
});

test("a sea of clouds is drawn into a picture of its own, over the land it lies on", () => {
	const clouds = createSkyClouds(renderer);
	const sky = drawn(() => clouds.render(view(), 320, 180));
	const land = new Texture();
	const sea: CloudSea = {
		top: 300,
		deep: 100,
		small: 8,
		clear: [0, 0, 100, 400],
		land: renderer.getContext().createTexture()!,
	};
	const below = drawn(() => clouds.renderSea(view(), 320, 180, sea));
	expect(below.length).toBeGreaterThan(0);
	expect(below.at(-1)!.into).not.toBe(sky.at(-1)!.into);
	expect(clouds.sea).not.toBe(clouds.texture);
	// The sky's own are drawn where they were.
	expect(drawn(() => clouds.render(view(), 320, 180)).at(-1)!.into).toBe(
		sky.at(-1)!.into,
	);
	renderer.getContext().deleteTexture(sea.land);
	land.dispose();
	clouds.dispose();
});

test("all that the clouds took from the card is given back", () => {
	const held = () => ({ ...card().held() });
	const before = held();
	const clouds = createSkyClouds(renderer);
	clouds.render(view(), 320, 180);
	expect(held().Texture!).toBeGreaterThan(before.Texture ?? 0);
	clouds.dispose();
	expect(held()).toEqual(before);
});
