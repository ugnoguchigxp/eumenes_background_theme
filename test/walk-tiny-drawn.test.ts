import { afterEach, beforeEach, expect, test } from "bun:test";
import type { Mesh, Scene, ShaderMaterial, WebGLRenderer } from "three";
import { createWalk } from "../src/themes/walk";
import {
	defaultWalkChoice,
	type WalkChoice,
} from "../src/themes/walk/environment";
import { createGlowMaker } from "../src/themes/walk/tiny/glow";
import { MM, plan, spans, WALL } from "../src/themes/walk/tiny/kinds";
import { wallsOf } from "../src/themes/walk/tiny/layout";
import { play, standIn, type Draw } from "./stand-ins";

let page: ReturnType<typeof standIn>;
beforeEach(() => {
	page = standIn();
});
afterEach(() => page.restore());

/** Metres once round the house. */
const ROUND = plan
	.round(() => 0)
	.reduce((sum, one) => sum + (one === "wall" ? WALL : spans[one].long), 0);

/** A walk through the house, drawn as far as its first picture. */
/** From `start` metres along its road on, or with null from where the walk itself has one begin. */
async function walking(
	choice: Partial<WalkChoice> = {},
	start: number | null = 30,
) {
	let wakes = 0;
	const layer = createWalk(page.host(320, 180), () => wakes++, {
		seed: 3,
		...(start !== null && { start }),
		now: () => new Date(2026, 5, 1, 12),
	})!;
	const chosen: WalkChoice = {
		...defaultWalkChoice,
		time: "day",
		season: "summer",
		land: "tiny",
		...choice,
	};
	layer.environment(chosen);
	let clock = 0;
	await play(layer, () => wakes >= 2 || layer.lost, { step: 0 });
	const card = page.cards.at(-1)!;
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
		/** Chooses anew; with reduced motion, so that it shows at once, or as one walks on. */
		choose(next: Partial<WalkChoice>, still = true) {
			Object.assign(chosen, next);
			layer.environment(chosen);
			return still ? picture(1, true) : picture();
		},
	};
}
const having = (drawn: Draw[], name: string) =>
	drawn.filter((one) => one.program.uniforms.has(name));
/** What a picture's rooms were last given. */
const last = <T = number>(drawn: Draw[], name: string) =>
	having(drawn, name).at(-1)?.program.uniforms.get(name) as T;

test("the house stands from the first picture on, and leaves nothing behind", async () => {
	const walk = await walking();
	const drawn = walk.picture();
	expect(having(drawn, "uCells").length).toBeGreaterThan(0);
	expect(drawn.length).toBeLessThan(120);
	expect(walk.layer.lost).toBe(false);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("it rains in the garden and not in the house, and the garden's dew is gone in winter", async () => {
	/** Whether rain is among what is drawn, and how large the dew's drops are. */
	const seen = async (choice: Partial<WalkChoice>) => {
		const walk = await walking(choice);
		const drawn = walk.picture();
		const rain = having(drawn, "uRain").length > 0;
		const dew = last(drawn, "uDew");
		walk.layer.dispose();
		expect(walk.card.held()).toEqual({});
		return { rain, dew };
	};
	const summer = await seen({ tiny: "garden" });
	expect(summer.rain).toBe(false);
	expect((await seen({ tiny: "garden", weather: "rain" })).rain).toBe(true);
	expect((await seen({ tiny: "study", weather: "rain" })).rain).toBe(false);
	const winter = await seen({ tiny: "garden", season: "winter" });
	expect(winter.dew).toBeLessThan(summer.dew / 2);
	const morning = await seen({ tiny: "garden", time: "morning" });
	expect(morning.dew).toBeGreaterThan(summer.dew);
}, 60_000);

test("a lamp is lit by night, and with reduced motion one picture stays", async () => {
	const walk = await walking({ tiny: "living" });
	const lamp = () => Math.max(...last<number[]>(walk.picture(), "uLamp"));
	expect(lamp()).toBe(0);
	// What the walls throw back is worked out for the new light too, and once only.
	const thrown = (drawn: Draw[]) =>
		having(having(drawn, "uLayer"), "uCells").length;
	expect(thrown(walk.choose({ time: "night" }))).toBeGreaterThan(300);
	expect(thrown(walk.choose({ time: "night" }))).toBe(0);
	expect(lamp()).toBeGreaterThan(1);
	// It is worked out on the walk too, and then rests until the light changes.
	walk.choose({ time: "day" }, false);
	const worked = Array.from({ length: 480 }, () => thrown(walk.picture()));
	expect(worked.reduce((sum, layers) => sum + layers)).toBeGreaterThan(1000);
	expect(worked.slice(-24)).toEqual(Array.from({ length: 24 }, () => 0));
	expect(walk.layer.render(3, false)).toBe(true);
	expect(walk.layer.render(4, true)).toBe(false);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("a second time round holds no more on the card than the first", async () => {
	const walk = await walking({ pace: "bike" });
	/** The most that was held while one went once round the house. */
	const round = () => {
		const from = walk.layer.walked;
		const most = { Buffer: 0, Texture: 0, Program: 0 };
		while (walk.layer.walked < from + ROUND) {
			walk.picture(0.25);
			const held = walk.card.held();
			for (const kind of ["Buffer", "Texture", "Program"] as const)
				most[kind] = Math.max(most[kind], held[kind] ?? 0);
		}
		return most;
	};
	const first = round();
	for (let i = 0; i < 2; i++) {
		const next = round();
		expect(next.Buffer).toBeLessThan(first.Buffer * 1.15);
		expect(next.Texture).toBeLessThanOrEqual(first.Texture * 1.1);
		expect(next.Program).toBeLessThanOrEqual(first.Program + 1);
	}
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("no shader is made once there is a picture, whichever room comes next or is chosen", async () => {
	const walk = await walking({ pace: "bike" });
	const made = walk.card.programs.length;
	const from = walk.layer.walked;
	while (walk.layer.walked < from + ROUND) walk.picture(0.25);
	expect(walk.card.programs).toHaveLength(made);
	walk.choose({ tiny: "garden" }, false);
	// (Until the old rooms have faded out, and then until the new ones are there.)
	for (let i = 0; i < 40; i++) walk.picture(0.1);
	let there = false;
	for (let i = 0; i < 2000 && !there; i++) {
		await Bun.sleep(0);
		there = walk.picture(0).length > 0;
	}
	expect(there).toBe(true);
	expect(walk.card.programs).toHaveLength(made);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("one room's glow is written into no other's cells, however their turns fall", () => {
	const written = new Map<unknown, Set<unknown>>();
	let into: { texture: unknown } | null = null;
	const card = {
		autoClear: true,
		getRenderTarget: () => into,
		setRenderTarget: (target: typeof into) => {
			into = target;
		},
		render(scene: Scene) {
			const { uniforms } = (scene.children[0] as Mesh)
				.material as ShaderMaterial;
			const by = written.get(into!.texture) ?? new Set();
			written.set(into!.texture, by.add(uniforms.uRoom!.value));
		},
	};
	const maker = createGlowMaker(card as unknown as WebGLRenderer);
	const rooms = [18, 8, 8].map((layers, room) => {
		const uniforms: Record<string, { value: unknown }> = {
			uRoom: { value: room },
		};
		return { room, layers, uniforms, glow: maker.of(uniforms) };
	});
	const done = [0, 0, 0];
	for (let i = 0; i < 200; i++)
		for (const { room, layers, uniforms, glow } of rooms) {
			glow.go(layers);
			const by = written.get(uniforms.uGlow!.value);
			if (by) expect([...by]).toEqual([room]);
			if (!glow.done) continue;
			done[room]!++;
			glow.changes(false);
		}
	expect(Math.min(...done)).toBeGreaterThan(1);
	for (const { glow } of rooms) glow.dispose();
	maker.dispose();
});

test("in another season the old garden stands until the new one's light is worked out", async () => {
	const walk = await walking({ tiny: "garden" });
	const unchanged = await walking({ tiny: "garden" });
	const held = ({ card } = walk) => card.held().Texture!;
	const before = held();
	walk.layer.environment({
		...defaultWalkChoice,
		time: "day",
		season: "winter",
		land: "tiny",
		tiny: "garden",
	});
	let most = 0;
	let both = 0;
	for (let i = 0; i < 24 * 20; i++) {
		walk.picture();
		unchanged.picture();
		most = Math.max(most, held());
		if (held() > held(unchanged)) both++;
	}
	// (Its shadows take a picture each, and its glow as many again.)
	expect(both).toBeGreaterThan(30);
	expect(most).toBeGreaterThan(before);
	expect(held()).toBe(held(unchanged));
	unchanged.layer.dispose();
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("rain falls between the garden's walls only, seen from in it and from the way there", async () => {
	const walk = await walking(
		{ weather: "rain", pace: "bike" },
		ROUND - (spans.garden.long + WALL) - 30,
	);
	/** From where to where there is a roof, in metres from the eye along the garden. */
	const roofs: (readonly [number, number])[] = [];
	const [from, to] = wallsOf("garden").map((y) => y * MM) as [number, number];
	for (let i = 0; i < 200; i++) {
		const drawn = having(walk.picture(0.1), "uRoof");
		if (!drawn.length) continue;
		const [low, high] = last<number[]>(drawn, "uRoof");
		roofs.push([low!, high!]);
	}
	const before = roofs.filter(([low]) => low < -1e3);
	const after = roofs.filter(([, high]) => high > 1e3);
	expect(before.length).toBeGreaterThan(5);
	expect(after.length).toBeGreaterThan(5);
	expect(before.length + after.length).toBe(roofs.length);
	// The wall that one comes through is ahead at first and then behind; the one at the end is ahead all the while.
	expect(Math.max(...before.map(([, high]) => high))).toBeGreaterThan(25);
	expect(Math.min(...before.map(([, high]) => high))).toBeLessThan(from - 30);
	expect(Math.min(...after.map(([low]) => low))).toBeGreaterThanOrEqual(0);
	expect(Math.max(...after.map(([low]) => low))).toBeLessThan(to - 35);
	walk.layer.dispose();
	// From one garden to the next there is a wall, and no roof.
	const gardens = await walking(
		{ tiny: "garden", weather: "rain", pace: "bike" },
		null,
	);
	/** How high the eaves are; far below, where nothing is kept off. */
	const eaves: number[] = [];
	for (let i = 0; i < 150; i++) {
		const drawn = having(gardens.picture(0.1), "uRoofWay");
		eaves.push(last<number[]>(drawn, "uRoofWay")[2]!);
	}
	// (One sets out in the house; from the middle of the first garden on there is a gate ahead.)
	const none = eaves.findIndex((up) => up < 0);
	expect(none).toBeGreaterThan(50);
	expect(Math.max(...eaves.slice(none))).toBeLessThan(0);
	gardens.layer.dispose();
}, 60_000);
