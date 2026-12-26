import { afterEach, beforeEach, expect, test } from "bun:test";
import {
	createTrain,
	defaultTrainChoice,
	trainLandscapes,
	type TrainChoice,
} from "../src/themes/train";
import { createLand } from "../src/places/railway/land";
import { createRoute, type EventKind } from "../src/places/railway/route";
import { lighthouses } from "../src/places/railway/seamarks";
import { quietly } from "./quiet";
import { play, standIn, type Draw } from "./stand-ins";

let page: ReturnType<typeof standIn>;
beforeEach(() => {
	// (The slow makers that have no brush to paint with run in threads of their own.)
	page = standIn({
		"mountain-worker": "apart",
		"dune-worker": "apart",
		"skyline-worker": "apart",
		"lava-worker": "apart",
	});
});
afterEach(() => page.restore());

const SEED = 3;
const route = createRoute(SEED);
/** The first of its kind on the line that the tests ride. */
const firstOf = (kind: EventKind) =>
	route.between(0, 60_000).find((event) => event.kind === kind)!;
const noon = () => new Date(2026, 5, 1, 12);

/** A ride from `start` metres along the line, drawn as far as its first picture. */
async function riding(choice: Partial<TrainChoice> = {}, start = 100) {
	let wakes = 0;
	const host = page.host(320, 180);
	const layer = createTrain(host, () => wakes++, {
		seed: SEED,
		start,
		now: noon,
	})!;
	const chosen: TrainChoice = {
		...defaultTrainChoice,
		time: "day",
		season: "summer",
		...choice,
	};
	layer.environment(chosen);
	// (The clock stands still meanwhile, or how long the loading takes would show in the picture.)
	let clock = 0;
	await play(layer, () => wakes >= 2 || layer.lost, { step: 0 });
	const card = page.cards.at(-1)!;
	const canvas = host.querySelector("canvas")!;
	let moving = false;
	/** One more picture, `after` seconds on: what was drawn for it. */
	const picture = (after = 1 / 12, still = false) => {
		const from = card.draws.length;
		clock += after;
		moving = layer.render(clock, still);
		return card.draws.slice(from);
	};
	picture();
	return {
		layer,
		card,
		canvas,
		picture,
		wakes: () => wakes,
		get moving() {
			return moving;
		},
		/** Chooses anew; with reduced motion, so that it shows at once. */
		choose(next: Partial<TrainChoice>) {
			Object.assign(chosen, next);
			layer.environment(chosen);
			return picture(1, true);
		},
		change(next: Partial<TrainChoice>) {
			Object.assign(chosen, next);
			layer.environment(chosen);
		},
	};
}
const uniform = <T = number>(drawn: Draw[], name: string) =>
	drawn
		.findLast((one) => one.program.uniforms.has(name))
		?.program.uniforms.get(name) as T;
/** The draws of bare rock, which alone is weathered. */
const rocks = (drawn: Draw[]) =>
	drawn.filter((one) =>
		one.program.shaders.some(({ source }) => source.includes("weatheredRock")),
	);
const rained = (drawn: Draw[]) =>
	drawn.some((one) => one.program.uniforms.has("uTunnel"));

test("no rain falls where a station's roof is over the platform, and beside it there is nothing to keep it off", async () => {
	const station = firstOf("station");
	const ride = await riding(
		{ weather: "rain" },
		(station.start + station.end) / 2,
	);
	/** How far along the map of what is overhead the passenger is, and how far across it. */
	const within = (drawn: Draw[]) => {
		const [x, , z] = uniform<number[]>(drawn, "uOverAt");
		const [wide, deep] = uniform<number[]>(drawn, "uOverSize");
		return [x! / wide!, z! / deep!];
	};
	const [along, across] = within(ride.picture());
	expect(along).toBeGreaterThan(0.2);
	expect(along).toBeLessThan(0.8);
	// (Whoever sits in the train looks out from beside it.)
	expect(across).toBeGreaterThan(0.8);
	ride.layer.dispose();
	const open = await riding({ weather: "rain" }, station.end + 60);
	expect(within(open.picture())[0]).toBeGreaterThan(1);
	open.layer.dispose();
}, 60_000);

test("by night less of the sky's light falls on the passenger, and the stations light their lamps", async () => {
	const station = firstOf("station");
	const ride = await riding({}, (station.start + station.end) / 2);
	const day = ride.picture(1, true);
	const [night, share] = [uniform(day, "uNight"), ride.layer.light[3]!];
	const dark = ride.choose({ time: "midnight" });
	expect(uniform(dark, "uNight")).toBeGreaterThan(night);
	expect(ride.layer.light[3]).toBeLessThan(share / 2);
	expect(ride.layer.light[6]).toBeGreaterThan(0.5);
	// The station is among what is drawn, and its lamps are on: brighter than they are by day.
	const lamps = (of: Draw[]) => uniform<number[]>(of, "uLampColour")[0]!;
	expect(lamps(dark)).toBeGreaterThan(lamps(ride.picture(1, true)) - 1e-6);
	expect(lamps(dark)).toBeGreaterThan(1);
	ride.layer.dispose();
	expect(ride.card.held()).toEqual({});
	expect(ride.canvas.isConnected).toBe(false);
}, 60_000);

test("at a platform in fine weather fewer pictures are drawn, in rain every one", async () => {
	const station = firstOf("station");
	const stop = (station.start + station.end) / 2;
	const ride = await riding({}, stop - 0.05);
	for (let i = 0; i < 30; i++) ride.picture(0.25);
	// A twenty-fourth of a second on, nothing is drawn; the sway of a standing train is none.
	expect(ride.picture(1 / 24)).toHaveLength(0);
	expect(ride.moving).toBe(true);
	expect(ride.picture(1 / 24).length).toBeGreaterThan(0);
	ride.change({ weather: "rain" });
	for (let i = 0; i < 8; i++) ride.picture(1);
	const wet = ride.picture(1 / 24);
	expect(uniform(wet, "uRain")).toBeGreaterThan(0.5);
	expect(ride.picture(1 / 24).length).toBeGreaterThan(0);
	// In a vision neither falls; one picture that stays shows a vision at once.
	expect(rained(ride.picture(1, true))).toBe(true);
	ride.layer.vision("manga");
	expect(rained(ride.picture(1, true))).toBe(false);
	ride.layer.dispose();
}, 60_000);

test("in a tunnel the lamps on its wall light the passenger, and rock stands at its mouth", async () => {
	const tunnel = firstOf("tunnel");
	const ride = await riding({}, tunnel.start - 20);
	expect(rocks(ride.picture(1, true)).length).toBeGreaterThan(0);
	ride.layer.dispose();
	const inside = await riding({}, (tunnel.start + tunnel.end) / 2);
	const shares: number[] = [];
	for (let i = 0; i < 12; i++) {
		inside.picture(1 / 24);
		shares.push(inside.layer.light[3]!);
		expect(inside.layer.light.slice(0, 3)).toEqual(
			Float32Array.of(0.86, 0.66, 0.44),
		);
	}
	// They pass the window one after another.
	expect(Math.max(...shares) - Math.min(...shares)).toBeGreaterThan(0.05);
	inside.layer.dispose();
	expect(inside.card.held()).toEqual({});
}, 60_000);

test("by the sea a lighthouse stands on a rock of its own, and its lamp turns by night", async () => {
	const land = createLand(createRoute(SEED, "sea"));
	const [light] = lighthouses(land, 0, 60_000);
	const ride = await riding({ landscape: "sea" }, light!.x);
	const day = ride.picture(1, true);
	expect(rocks(day).length).toBeGreaterThan(0);
	expect(uniform(day, "uBurning")).toBeUndefined();
	const night = ride.choose({ time: "midnight" });
	expect(uniform(night, "uBurning")).toBe(1);
	// Ridden on, one more of the rock is made at each picture until all of it stands.
	const turned: number[] = [];
	for (let i = 0; i < 6; i++)
		turned.push(uniform(ride.picture(0.25), "uTurned"));
	expect(new Set(turned).size).toBe(turned.length);
	ride.layer.dispose();
	expect(ride.card.held()).toEqual({});
}, 60_000);

test("another landscape fades out and in again, and the old line's pieces are given back", async () => {
	const ride = await riding({ landscape: "city" });
	for (let i = 0; i < 3; i++) ride.picture(0.5);
	expect(ride.canvas.style.opacity).toBe("");
	const first = ride.card.held().Buffer!;
	ride.change({ landscape: "fields" });
	ride.picture();
	expect(ride.canvas.style.opacity).toBe("1");
	ride.picture(0.25);
	expect(Number(ride.canvas.style.opacity)).toBeCloseTo(0.5, 5);
	ride.picture(0.25);
	expect(ride.canvas.style.opacity).toBe("0");
	ride.picture(0.25);
	expect(Number(ride.canvas.style.opacity)).toBeCloseTo(0.5, 5);
	ride.picture(0.25);
	expect(ride.canvas.style.opacity).toBe("");
	for (const landscape of trainLandscapes) {
		const drawn = ride.choose({ landscape });
		expect(drawn.some((one) => one.instances > 1)).toBe(true);
		for (let i = 0; i < 3; i++) ride.picture(0.25);
	}
	expect(ride.card.held().Buffer!).toBeLessThan(first * 2);
	// A landscape chosen with reduced motion on the way out is there at once.
	ride.change({ landscape: "mountains" });
	ride.picture();
	ride.picture(1, true);
	expect(ride.canvas.style.opacity).toBe("");
	expect(ride.moving).toBe(false);
	const before = ride.card.held();
	ride.layer.resize();
	ride.layer.resize();
	ride.picture(1, true);
	expect(ride.card.held()).toEqual(before);
	ride.layer.dispose();
	expect(ride.card.held()).toEqual({});
}, 60_000);

test("a picture that cannot be drawn loses the layer, and the card is let go", async () => {
	const ride = await riding();
	const wakes = ride.wakes();
	ride.card.gl.drawElements = () => {
		throw new Error("The card gave up");
	};
	ride.card.gl.drawElementsInstanced = ride.card.gl.drawElements;
	const said = await quietly(() => ride.picture(0.25));
	expect(said).toContain("Train unavailable: Error: The card gave up");
	expect(ride.moving).toBe(false);
	expect(ride.layer.lost).toBe(true);
	expect(ride.wakes()).toBe(wakes + 1);
	expect(ride.card.state.lost).toBe(true);
	expect(ride.picture()).toHaveLength(0);
	ride.layer.dispose();
}, 60_000);

test("a lost context is told of once", async () => {
	const ride = await riding();
	const wakes = ride.wakes();
	await quietly(() => {
		ride.canvas.dispatchEvent(new Event("webglcontextlost"));
		ride.canvas.dispatchEvent(new Event("webglcontextlost"));
	});
	expect(ride.layer.lost).toBe(true);
	expect(ride.wakes()).toBe(wakes + 1);
	expect(ride.picture()).toHaveLength(0);
	ride.layer.dispose();
}, 60_000);

test("without WebGL the layer is lost and nothing is thrown", async () => {
	page.state.webgl = false;
	let wakes = 0;
	const layer = createTrain(page.host(320, 180), () => wakes++, {
		seed: SEED,
		now: noon,
	})!;
	const said = await quietly(() => play(layer, () => layer.lost, { step: 0 }));
	expect(said).toContainEqual(expect.stringMatching(/^Train unavailable: /));
	expect(wakes).toBe(1);
	expect(layer.nearestBird).toBe(Number.POSITIVE_INFINITY);
	layer.dispose();
}, 60_000);

test("a train left before it is made asks for no card", async () => {
	let wakes = 0;
	const layer = createTrain(page.host(320, 180), () => wakes++, {
		seed: SEED,
		now: noon,
	})!;
	layer.dispose();
	await new Promise((resume) => setTimeout(resume, 500));
	expect(wakes).toBe(0);
	expect(page.cards).toHaveLength(0);
}, 60_000);
