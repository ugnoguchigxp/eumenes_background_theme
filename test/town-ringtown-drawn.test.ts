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

/** A walk round the ring, drawn as far as its first picture. */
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
		land: "spacestation",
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
const bright = (drawn: Draw[], name: string) =>
	uniform<number[]>(drawn, name).reduce((all, c) => all + c, 0);

const piped = (drawn: Draw[]) =>
	drawn.filter((one) => one.program.uniforms.has("uPipes"));

test("the ceilings' lamps are dim by night, and Earth's rain only comes to the sprinklers", async () => {
	const walk = await walking({ spacestation: "farm" });
	const noon = walk.picture(1, true);
	const [room, house] = [bright(noon, "uRoom"), bright(noon, "uHouse")];
	expect(uniform(noon, "uSprinkled")).toBe(0);
	expect(piped(noon)).toHaveLength(0);
	const night = walk.choose({ time: "midnight" });
	expect(bright(night, "uRoom")).toBeLessThan(room / 3);
	expect(bright(night, "uHouse")).toBeLessThan(house / 2);
	expect(bright(night, "uSunIn")).toBe(0);
	// No rain falls in there, but the fields are watered as long as it rains outside.
	const wet = walk.choose({ weather: "rain" });
	expect(wet.some((one) => one.program.uniforms.has("uTunnel"))).toBe(false);
	expect(uniform(wet, "uSprinkled")).toBeGreaterThan(0.5);
	expect(piped(wet).length).toBeGreaterThan(0);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("every part of the ring can be kept to, on one card", async () => {
	const walk = await walking();
	for (const spacestation of walkAreas.spacestation) {
		const drawn = walk.choose({ spacestation });
		expect(drawn.some((one) => one.instances > 1)).toBe(true);
		expect(uniform(drawn, "uMade")).toBeGreaterThan(100);
		// A few pictures on, for what is made a little at a time.
		for (let i = 0; i < 3; i++) walk.picture(0.25);
	}
	expect(walk.layer.lost).toBe(false);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);
