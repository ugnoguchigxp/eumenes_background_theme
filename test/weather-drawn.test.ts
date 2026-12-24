import { afterEach, beforeEach, expect, test } from "bun:test";
import {
	BoxGeometry,
	Mesh,
	MeshBasicMaterial,
	PerspectiveCamera,
	Scene,
	WebGLRenderer,
} from "three";
import { atmosphere, inputsOf } from "../src/parts/climate/atmosphere";
import type { SceneryWeather } from "../src/parts/climate/choice";
import type { Look } from "../src/parts/vision/kinds";
import { createWeather, type WeatherMotion } from "../src/parts/weather/three";
import { standIn } from "./stand-ins";

let page: ReturnType<typeof standIn>;
beforeEach(() => {
	page = standIn();
});
afterEach(() => page.restore());

const under = (weather: SceneryWeather) =>
	atmosphere(
		inputsOf(new Date(2026, 6, 14, 12), {
			time: "day",
			season: "summer",
			weather,
		}),
	);

const moving: WeatherMotion = {
	origin: [3, 2, -5],
	velocity: [22, 0, 0],
	speed: 22,
	dt: 0.1,
	still: false,
};

function glazed(glass = true) {
	const renderer = new WebGLRenderer({
		canvas: document.createElement("canvas"),
	});
	renderer.setSize(320, 180, false);
	const box = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
	const scene = new Scene().add(box);
	const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 100);
	const look: Look = { vision: "none" };
	const weather = createWeather(renderer, glass, look);
	weather.resize(320, 180, 1);
	const card = page.cards.at(-1)!;
	let clock = 0;
	/** Draws one picture; gives what was drawn for it by a program that has the uniform. */
	function frame(
		light: ReturnType<typeof under>,
		motion: Partial<WeatherMotion> = {},
		at = (clock += 0.1),
	) {
		const from = card.draws.length;
		weather.render(scene, camera, light, at, { ...moving, ...motion });
		const drawn = card.draws.slice(from);
		const by = (name: string) =>
			drawn.find(({ program }) =>
				program.inputs.some((one) => one.name === name),
			)?.program.uniforms;
		return { rain: by("uRain"), snow: by("uSnow"), glass: by("uBackdrop") };
	}
	function dispose() {
		weather.dispose();
		box.geometry.dispose();
		box.material.dispose();
		renderer.dispose();
	}
	return { renderer, weather, look, card, frame, dispose };
}

test("rain falls in wet weather, snow in snow, and neither on a fine day or in a tunnel", () => {
	const { frame, dispose } = glazed();
	const wet = under("rain");
	const roof = {
		way: [0, -1],
		ahead: 3,
		behind: 2,
		left: 5,
		right: 6,
		up: 2.3,
	} as const;
	const rainy = frame(wet, { roof, tunnel: 0.5 });
	expect(rainy.rain!.get("uRain")).toBe(wet.rain);
	expect(rainy.rain!.get("uRoof")).toEqual([-2, 3, -5, 6]);
	expect(rainy.rain!.get("uRoofWay")).toEqual([0, -1, 2.3]);
	expect(rainy.rain!.get("uTunnel")).toBe(0.5);
	expect(rainy.rain!.get("uVelocity")).toEqual([22, 0, 0]);
	expect(rainy.snow).toBeUndefined();

	const cold = under("snow");
	const snowy = frame(cold);
	expect(snowy.snow!.get("uSnow")).toBe(cold.snow);
	// (In the open the eaves are under all that falls.)
	expect((snowy.snow!.get("uRoofWay") as unknown as number[])[2]).toBeLessThan(
		-100,
	);
	expect(snowy.rain).toBeUndefined();

	const fine = frame(under("fine"));
	expect(fine.snow).toBeUndefined();
	expect(fine.rain).toBeUndefined();
	const indoors = frame(wet, { tunnel: 1 });
	expect(indoors.rain).toBeUndefined();
	dispose();
});

test("what falls goes on as the clock runs, and stands as it is in a still picture", () => {
	const { frame, dispose } = glazed(false);
	const falls = (weatherOf: "rain" | "snow", still: boolean, clock: number) => {
		const drawn = frame(under(weatherOf), { still }, clock);
		const at = (drawn.rain ?? drawn.snow)!.get("uFallNearSlow");
		// A copy: the card goes on writing into what it was given.
		return [...(at as number[])];
	};
	for (const sort of ["rain", "snow"] as const) {
		const first = falls(sort, false, 1);
		const next = falls(sort, false, 1.1);
		expect(next).not.toEqual(first);
		const held = falls(sort, true, 2);
		expect(falls(sort, true, 9)).toEqual(held);
		// Each stays within its box, however long it has fallen.
		for (const share of held) {
			expect(share).toBeGreaterThanOrEqual(0);
			expect(share).toBeLessThan(1);
		}
	}
	dispose();
});

test("drops stay on the window after the rain, dry up, and their picture of the view is given back", () => {
	const { weather, renderer, card, frame, dispose } = glazed();
	const fine = under("fine");
	expect(frame(fine).glass).toBeUndefined();
	const dry = card.held().Texture ?? 0;
	for (let i = 0; i < 12; i++) frame(under("rain"));
	expect(weather.activeDrops).toBe(true);
	const wet = card.held().Texture!;
	expect(wet).toBeGreaterThan(dry);
	// Another size of window: another picture for the drops to bend, in place of the old one.
	renderer.setSize(400, 200, false);
	weather.resize(400, 200, 1);
	const after = frame(fine);
	expect(after.glass!.get("uAspect")).toBe(2);
	const resized = card.held().Texture!;
	frame(fine);
	expect(card.held().Texture).toBe(resized);
	for (let i = 0; i < 900 && weather.activeDrops; i++)
		frame(fine, { shelter: 1 });
	expect(weather.activeDrops).toBe(false);
	// The last one dry, the next picture without rain lets go of what the drops were seen through.
	const { glass } = frame(fine);
	expect(glass).toBeUndefined();
	dispose();
	expect(card.held().Buffer).toBeUndefined();
	expect(card.held().Program).toBeUndefined();
}, 30_000);

test("in a vision nothing falls and no drop is drawn", () => {
	const { weather, look, frame, dispose } = glazed();
	for (let i = 0; i < 6; i++) frame(under("rain"));
	look.vision = "wireframe";
	const seen = frame(under("rain"), { still: true });
	expect(weather.vision).toBe("wireframe");
	expect(seen.rain).toBeUndefined();
	expect(seen.glass).toBeUndefined();
	look.vision = "none";
	expect(frame(under("rain")).rain).toBeDefined();
	dispose();
});
