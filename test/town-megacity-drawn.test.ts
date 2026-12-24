import { afterEach, beforeEach, expect, test } from "bun:test";
import { createWalk } from "../src/themes/walk";
import { cityFov } from "../src/themes/walk/city-scene";
import {
	defaultWalkChoice,
	walkAreas,
	type WalkChoice,
} from "../src/themes/walk/environment";
import { quietly } from "./quiet";
import { play, standIn, type Draw } from "./stand-ins";

let page: ReturnType<typeof standIn>;
beforeEach(() => {
	page = standIn();
});
afterEach(() => page.restore());

/** A walk through the megacity, drawn as far as its first picture. */
async function walking(
	choice: Partial<WalkChoice> = {},
	{ width = 320, height = 180, start = 100 } = {},
) {
	let wakes = 0;
	const layer = createWalk(page.host(width, height), () => wakes++, {
		seed: 3,
		start,
		now: () => new Date(2026, 5, 1, 12),
	})!;
	const chosen: WalkChoice = {
		...defaultWalkChoice,
		time: "day",
		season: "summer",
		land: "cyberpunk",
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
		/** Chooses anew and waits out the fade to the new road. */
		choose(next: Partial<WalkChoice>, again = 0) {
			Object.assign(chosen, next);
			layer.environment(chosen, again);
			picture();
			picture(0.6);
			return picture(0.6);
		},
	};
}
const uniform = <T = number>(drawn: Draw[], name: string) =>
	drawn
		.findLast((one) => one.program.uniforms.has(name))
		?.program.uniforms.get(name) as T;

test("the city's lamps come on by night and its daylight goes", async () => {
	const walk = await walking();
	const sun = (drawn: Draw[]) =>
		uniform<number[]>(drawn, "uSunlight").reduce((all, c) => all + c, 0);
	const noon = walk.picture(1, true);
	const [lamps, light] = [uniform(noon, "uLamps"), sun(noon)];
	const dark = walk.layer.light[6]!;
	walk.layer.environment({
		...defaultWalkChoice,
		land: "cyberpunk",
		season: "summer",
		time: "midnight",
	});
	const midnight = walk.picture(1, true);
	expect(uniform(midnight, "uLamps")).toBeGreaterThan(lamps);
	expect(sun(midnight)).toBeLessThan(light / 4);
	expect(walk.layer.light[6]).toBeGreaterThan(dark);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("every district can be kept to, one after another on one card", async () => {
	const walk = await walking();
	const buffers = () => walk.card.held().Buffer!;
	const first = buffers();
	for (const cyberpunk of walkAreas.cyberpunk) {
		const drawn = walk.choose({ cyberpunk });
		expect(drawn.some((one) => one.instances > 1)).toBe(true);
		expect(uniform(drawn, "uMade")).toBeGreaterThan(100);
	}
	// What the roads before had built is gone: the card holds no more for having gone through them all.
	expect(buffers()).toBeLessThan(first * 2);
	expect(walk.layer.lost).toBe(false);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("rain falls in the open street and not under a hall's roof, and none in a vision", async () => {
	const walk = await walking({ weather: "rain", cyberpunk: "avenue" });
	expect(uniform(walk.picture(), "uRain")).toBeGreaterThan(0.5);
	/** How far one is sheltered, walking on until that is as asked. Wholly under a roof, no rain is drawn at all. */
	const walkTo = (enough: (roof: number) => boolean) => {
		const roofIn = (drawn: Draw[]) => uniform(drawn, "uTunnel") ?? 1;
		let roof = roofIn(walk.picture());
		for (let i = 0; i < 400 && !enough(roof); i++)
			roof = roofIn(walk.picture(0.25));
		return roof;
	};
	// Here and there something hangs over the street, but not all the way.
	expect(walkTo((roof) => roof < 0.1)).toBeLessThan(0.1);
	for (const cyberpunk of ["station", "arcade"] as const) {
		walk.choose({ cyberpunk });
		expect(walkTo((roof) => roof === 1)).toBe(1);
	}
	// Out in the open again, one picture that stays shows a vision at once, and no rain in it.
	walk.choose({ cyberpunk: "avenue" });
	walkTo((roof) => roof < 0.1);
	const rained = (drawn: Draw[]) =>
		drawn.some((one) => one.program.uniforms.has("uTunnel"));
	expect(rained(walk.picture(1, true))).toBe(true);
	walk.layer.vision("manga");
	const painted = walk.picture(1, true);
	expect(painted.length).toBeGreaterThan(0);
	expect(rained(painted)).toBe(false);
	walk.layer.dispose();
}, 60_000);

test("a barge is out on the water by the quay, and none in a street without a canal", async () => {
	// (Set out in from the start, a road has nothing but its district.)
	for (const [cyberpunk, afloat] of [
		["quay", true],
		["neon", false],
	] as const) {
		const walk = await walking({ cyberpunk });
		const seen = uniform<number[]>(walk.picture(), "uBoat");
		expect(seen.some((n) => n !== 0)).toBe(afloat);
		walk.layer.dispose();
		expect(walk.card.held()).toEqual({});
	}
}, 60_000);

test("far along the road the numbers stay small, and an upright picture sees more from top to bottom", async () => {
	expect(cityFov(16 / 9)).toBeLessThan(cityFov(1));
	expect(cityFov(1)).toBeLessThan(cityFov(9 / 16));
	expect(cityFov(9 / 16)).toBe(cityFov(0.1));
	const walk = await walking({}, { width: 180, height: 320, start: 4000 });
	// (The town's own programs; the last passes look straight on.)
	const street = walk
		.picture()
		.filter((one) => one.program.uniforms.has("uGrime"));
	const eye = uniform<number[]>(street, "cameraPosition");
	expect(Math.hypot(eye[0]!, eye[2]!)).toBeLessThan(1500);
	const lens = uniform<number[]>(street, "projectionMatrix")[5]!;
	const degrees = (Math.atan(1 / lens) * 360) / Math.PI;
	expect(degrees).toBeCloseTo(cityFov(180 / 320), 3);
	const before = walk.card.held();
	walk.layer.resize();
	walk.layer.resize();
	walk.picture();
	expect(walk.card.held()).toEqual(before);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("with reduced motion one picture stays, and the same district is set out in anew when asked", async () => {
	const walk = await walking({ cyberpunk: "market" });
	walk.picture(1, true);
	const stood = walk.layer.walked;
	walk.picture(1, true);
	expect(walk.layer.walked).toBe(stood);
	expect(walk.layer.gait).toBeNull();
	walk.picture(0.25);
	walk.picture(0.25);
	expect(walk.layer.walked).toBeGreaterThan(stood);
	const gone = walk.layer.walked;
	walk.choose({}, 1);
	walk.choose({}, 2);
	expect(walk.layer.walked).not.toBe(gone);
	expect(walk.layer.lost).toBe(false);
	walk.layer.dispose();
}, 60_000);

/** A walk whose city is loaded, and not yet made by the card. */
async function loaded() {
	let wakes = 0;
	const layer = createWalk(page.host(320, 180), () => wakes++, {
		seed: 3,
		start: 100,
		now: () => new Date(2026, 5, 1, 12),
	})!;
	layer.environment({ ...defaultWalkChoice, land: "cyberpunk" });
	await play(layer, () => wakes >= 1, { step: 0 });
	return { layer, card: page.cards[0]!, wakes: () => wakes };
}

test("a walk left while the city is still being made leaves nothing behind", async () => {
	const walk = await loaded();
	// This asks the card to make what it needs; the page is left before that is done.
	walk.layer.render(0.04, false);
	walk.layer.dispose();
	await new Promise((resume) => setTimeout(resume, 200));
	expect(walk.wakes()).toBe(1);
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("a card that fails while the city is being made leaves the layer lost", async () => {
	const walk = await loaded();
	walk.card.gl.fenceSync = () => {
		throw new Error("The card gave up");
	};
	const said = await quietly(() =>
		play(walk.layer, () => walk.layer.lost, { step: 0 }),
	);
	expect(said).toEqual(["Walk unavailable: Error: The card gave up"]);
	expect(walk.wakes()).toBe(2);
	walk.layer.dispose();
}, 60_000);
