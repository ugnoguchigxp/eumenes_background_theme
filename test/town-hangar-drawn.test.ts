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

/** A walk through the hangar, drawn as far as its first picture. */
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
		land: "hangar",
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
/** Of the walls' own numbers: the last passes have some of the same names. */
const bright = (drawn: Draw[], name: string) =>
	uniform<number[]>(
		drawn.filter((one) => one.program.uniforms.has("uRoom")),
		name,
	).reduce((all, c) => all + c, 0);

test("by night some of the ceiling's lamps are out and the low ones burn brighter", async () => {
	const walk = await walking();
	const noon = walk.picture(1, true);
	const low = bright(noon, "uLow");
	expect(uniform(noon, "uFew")).toBe(0);
	const night = walk.choose({ time: "midnight" });
	expect(uniform(night, "uFew")).toBe(1);
	expect(bright(night, "uLow")).toBeGreaterThan(low);
	// The one who walks there is lit from straight above, whatever the hour.
	expect(walk.layer.light[4]).toBeCloseTo(0, 5);
	expect(walk.layer.light[5]).toBe(1);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("the weather of Earth stays outside", async () => {
	const walk = await walking({ weather: "rain" });
	const rain = walk.picture(1, true);
	expect(rain.some((one) => one.program.uniforms.has("uTunnel"))).toBe(false);
	expect(uniform(rain, "uWet")).toBe(0);
	expect(uniform(rain, "uCloud")).toBe(1);
	walk.layer.dispose();
}, 60_000);

test("only the scrapyard has molten metal to light it", async () => {
	const walk = await walking({ hangar: "floor" });
	/** Where the two yards near by begin; far off the world when there is none. */
	const yards = () =>
		uniform<number[]>(walk.picture(), "uYard").filter((_, i) => i % 4 === 0);
	expect(yards()).toEqual([1e6, 1e6]);
	walk.choose({ hangar: "scrap" });
	expect(yards()[0]).toBeLessThan(1e5);
	const burning = uniform<number[]>(walk.picture(1), "uMelt").slice(0, 4);
	const later = uniform<number[]>(walk.picture(1), "uMelt").slice(0, 4);
	// What is molten never burns quite evenly.
	expect(later[3]).not.toBe(burning[3]);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("every hall can be kept to, and going through them all holds no more on the card", async () => {
	const walk = await walking();
	const first = walk.card.held().Buffer!;
	for (const hangar of walkAreas.hangar) {
		const drawn = walk.choose({ hangar });
		expect(drawn.some((one) => one.instances > 1)).toBe(true);
		expect(uniform(drawn, "uMade")).toBeGreaterThan(100);
	}
	expect(walk.card.held().Buffer!).toBeLessThan(first * 2);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);
