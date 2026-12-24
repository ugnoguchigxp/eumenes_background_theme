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

/** A walk through a temple's gardens, drawn as far as its first picture. */
async function walking(choice: Partial<WalkChoice> = {}, start = 125) {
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
		land: "garden",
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
		/** Chooses anew; with reduced motion, so that it shows at once. */
		choose(next: Partial<WalkChoice>) {
			Object.assign(chosen, next);
			layer.environment(chosen);
			return picture(1, true);
		},
	};
}
const having = (drawn: Draw[], name: string) =>
	drawn.filter((one) => one.program.uniforms.has(name));

test("the gardens stand from the first picture on, and leave nothing behind", async () => {
	const walk = await walking();
	const drawn = walk.picture();
	// The sand with its furrows, the islands' sheet, and the trees' pictures.
	expect(having(drawn, "uRake").length).toBeGreaterThan(0);
	expect(having(drawn, "uCardGone").some((one) => one.instances > 50)).toBe(
		true,
	);
	expect(drawn.length).toBeLessThan(400);
	expect(walk.layer.lost).toBe(false);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

const last = <T = number>(drawn: Draw[], name: string) =>
	having(drawn, name).at(-1)?.program.uniforms.get(name) as T;
test("rain falls in the garden and not under the roofs that one walks beneath", async () => {
	const at: Record<string, number[]> = {};
	// (Before the gate, in the middle of the first court's veranda, and in the corridor after it.)
	for (const [name, start] of [
		["path", 5],
		["court", 125],
		["corridor", 165],
	] as const) {
		const walk = await walking({ weather: "rain" }, start);
		const drawn = walk.picture();
		at[name] = [
			...last<number[]>(drawn, "uRoof"),
			last<number[]>(drawn, "uRoofWay")[2]!,
		];
		walk.layer.dispose();
		expect(walk.card.held()).toEqual({});
	}
	// (Behind, ahead, left and right, and how high over one's eyes: far below them without one.)
	const covers = ([behind, ahead, left, right, up]: number[]) =>
		behind! < 0 && ahead! > 1 && left! < -0.5 && right! > 0.5 && up! > 0.5;
	expect(covers(at.path!)).toBe(false);
	expect(covers(at.court!)).toBe(true);
	expect(covers(at.corridor!)).toBe(true);
}, 60_000);

test("each area can be kept to: what is its own is drawn there, and the sand only by the courts", async () => {
	const walk = await walking({ pace: "bike" });
	/** What of the areas' own is among what is drawn once one is well on the way. */
	const own = (garden: (typeof walkAreas.garden)[number]) => {
		walk.choose({ garden });
		const seen = new Set<string>();
		for (let k = 0; k < 60; k++) {
			const drawn = walk.picture(0.25);
			// (What one came by lies behind for a while.)
			if (k < 32) continue;
			for (const [what, name] of Object.entries({
				sand: "uRake",
				water: "uMirror",
				canes: "uCaneSprays",
			}))
				if (having(drawn, name).length) seen.add(what);
		}
		return [...seen].sort().join();
	};
	expect(
		Object.fromEntries(walkAreas.garden.slice(1).map((one) => [one, own(one)])),
	).toEqual({
		gate: "",
		court: "sand",
		pond: "water",
		pagoda: "",
		bamboo: "canes",
		cedars: "",
	});
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);

test("a second time round holds no more on the card than the first", async () => {
	const walk = await walking({ pace: "bike" });
	/** The most that was held while one went on for some 630 m: once round. */
	const round = () => {
		const from = walk.layer.walked;
		let most = 0;
		while (walk.layer.walked < from + 630) {
			walk.picture(0.4);
			most = Math.max(most, walk.card.held().Buffer!);
		}
		return most;
	};
	const first = round();
	// (Not every court holds as much as the next.)
	expect(round()).toBeLessThan(first * 1.15);
	walk.layer.dispose();
	expect(walk.card.held()).toEqual({});
}, 60_000);
