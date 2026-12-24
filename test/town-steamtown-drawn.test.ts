import { afterEach, beforeEach, expect, test } from "bun:test";
import { createWalk } from "../src/themes/walk";
import {
	defaultWalkChoice,
	walkAreas,
	type WalkChoice,
} from "../src/themes/walk/environment";
import { play, standIn, type Draw } from "./stand-ins";

let page: ReturnType<typeof standIn>;
beforeEach(() => {
	page = standIn();
});
afterEach(() => page.restore());

/** A walk through the old town, drawn as far as its first picture. */
async function walking(choice: Partial<WalkChoice> = {}, start = 100) {
	let wakes = 0;
	const layer = createWalk(page.host(320, 180), () => wakes++, {
		seed: 3,
		start,
		now: () => new Date(2026, 5, 1, 12),
	})!;
	const chosen: WalkChoice = {
		...defaultWalkChoice,
		time: "day",
		season: "summer",
		land: "steampunk",
		...choice,
	};
	layer.environment(chosen);
	// (The clock stands still meanwhile, or how long the loading takes would show in the picture.)
	let clock = 0;
	await play(layer, () => wakes >= 2 || layer.lost, { step: 0 });
	const card = page.cards.at(-1)!;
	/** One more picture, `after` seconds on: what was drawn for it. */
	const picture = (after = 1 / 24, still = false) => {
		const from = card.draws.length;
		clock += after;
		layer.render(clock, still);
		return card.draws.slice(from);
	};
	picture();
	return {
		layer,
		card,
		picture,
		/** Chooses anew; with reduced motion, so that it shows at once. */
		choose(next: Partial<WalkChoice>) {
			Object.assign(chosen, next);
			layer.environment(chosen);
			return picture(1, true);
		},
	};
}
const uniform = <T = number>(drawn: Draw[], name: string) =>
	drawn
		.findLast((one) => one.program.uniforms.has(name))
		?.program.uniforms.get(name) as T;
/** The programs that were handed this number. */
const having = (drawn: Draw[], name: string) =>
	drawn.filter((one) => one.program.uniforms.has(name));

test("by night the lamps are lit and each lantern glows, by day none does", async () => {
	const walk = await walking();
	const noon = walk.picture(1, true);
	const lamps = uniform(noon, "uLamps");
	expect(having(noon, "uOrb")).toHaveLength(0);
	const night = walk.choose({ time: "midnight" });
	expect(uniform(night, "uLamps")).toBeGreaterThan(lamps);
	expect(uniform(night, "uOrb")).toBeGreaterThan(0);
	// Many lanterns in one call, each its own card.
	expect(having(night, "uOrb")[0]!.instances).toBeGreaterThan(5);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("a clear noon has no veil before the sky, mist and night lay one", async () => {
	const walk = await walking({ weather: "clear" });
	expect(having(walk.picture(1, true), "uVeil")).toHaveLength(0);
	const reach = uniform(walk.picture(1, true), "uHazeDistance");
	const mist = walk.choose({ weather: "fog" });
	expect(uniform(mist, "uVeil")).toBeGreaterThan(0.3);
	expect(uniform(mist, "uHazeDistance")).toBeLessThan(reach);
	const night = walk.choose({ weather: "clear", time: "midnight" });
	expect(uniform(night, "uVeil")).toBeGreaterThan(0);
	walk.layer.dispose();
}, 60_000);

test("every quarter can be kept to, and going through them all holds no more on the card", async () => {
	const walk = await walking();
	const first = walk.card.held().Buffer!;
	for (const steampunk of walkAreas.steampunk) {
		const drawn = walk.choose({ steampunk });
		expect(drawn.some((one) => one.instances > 1)).toBe(true);
		expect(uniform(drawn, "uMade")).toBeGreaterThan(100);
	}
	expect(walk.card.held().Buffer!).toBeLessThan(first * 2);
	expect(walk.layer.lost).toBe(false);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("far along the road the town's own numbers stay small", async () => {
	const walk = await walking({ steampunk: "place" }, 4000);
	const street = having(walk.picture(), "uGrain");
	const eye = uniform<number[]>(street, "cameraPosition");
	expect(Math.hypot(eye[0]!, eye[2]!)).toBeLessThan(1500);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);
