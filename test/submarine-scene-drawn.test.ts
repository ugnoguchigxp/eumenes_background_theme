/**
 * The view from the small craft as it is drawn, from its own entry on the stand-in card: what the
 * passenger's choices change, what a still picture and a vision do, and what is given back.
 */
import { afterAll, beforeAll, expect, spyOn, test } from "bun:test";
import {
	createSubmarine,
	defaultSubmarineChoice,
	submarineSights,
	type SubmarineChoice,
} from "../src/themes/submarine";
import { quietly } from "./quiet";
import { play, standIn, type FakeCard } from "./stand-ins";

const SEED = 3;
const noon = () => new Date(2026, 6, 14, 12);

let page: ReturnType<typeof standIn>;
let sea: ReturnType<typeof createSubmarine>;
let card: FakeCard;
let woken = 0;
let clock = 0;
/** The area behind the figure, whose size a test changes. */
const area = document.createElement("div");
const size = { width: 320, height: 180 };
Object.defineProperties(area, {
	clientWidth: { get: () => size.width },
	clientHeight: { get: () => size.height },
});
/** What was chosen before the scene was made. */
const wanted = submarineSights[1]!;
/** What the entry said while it was not yet ready. */
let early: { moving: boolean; place: unknown; light: number[] };

beforeAll(async () => {
	page = standIn({ "mountain-worker": "apart", "skyline-worker": "apart" });
	document.body.append(area);
	sea = createSubmarine(area, () => woken++, {
		seed: SEED,
		start: 100,
		now: noon,
	});
	sea.environment({ ...defaultSubmarineChoice, sight: wanted });
	early = {
		moving: sea.render(0, false),
		place: sea.place,
		light: [...sea.light],
	};
	clock = await play(sea, () => woken > 0);
	card = page.cards[0]!;
}, 120_000);
afterAll(() => {
	sea?.dispose();
	area.remove();
	page.restore();
});

/** One picture, `step` seconds on; what was drawn for it. */
function picture(still = false, step = 0.25) {
	const from = card.draws.length;
	clock += step;
	sea.render(clock, still);
	return card.draws.slice(from);
}
const choose = (choice: Partial<SubmarineChoice>) =>
	sea.environment({ ...defaultSubmarineChoice, sight: wanted, ...choice });
const amount = (light: ArrayLike<number>) =>
	(light[0]! + light[1]! + light[2]!) * light[3]!;

test("before its first picture there is the bright water's light and no place; then it is where it was told to start", () => {
	expect(early.moving).toBe(true);
	expect(early.place).toBeUndefined();
	expect(early.light[3]).toBeGreaterThan(0);
	const drawn = picture(true);
	expect(drawn.length).toBeGreaterThan(10);
	expect(drawn.at(-1)!.into).toBeNull();
	// The sight chosen before the first picture is that of the very first dive.
	expect(sea.place).toMatchObject({ time: 100, dive: 0, sight: wanted });
});

test("the voyage goes on with the clock, a still picture holds it, and a long gap does not leap", () => {
	picture();
	const { time } = sea.place!;
	picture();
	expect(sea.place!.time).toBeCloseTo(time + 0.25);
	picture(false, 600);
	expect(sea.place!.time).toBeCloseTo(time + 0.5);
	picture(true, 1);
	expect(sea.place!.time).toBeCloseTo(time + 0.5);
	expect(sea.render(clock, true)).toBe(false);
});

test("a newly chosen time turns the light over a few seconds, at once in a still picture", () => {
	choose({ time: "day" });
	picture(true);
	const day = [...sea.light];
	choose({ time: "midnight" });
	picture();
	const turning = amount(sea.light);
	for (let i = 0; i < 20; i++) picture();
	const night = amount(sea.light);
	expect(night).toBeLessThan(amount(day));
	expect(turning).toBeGreaterThan(night);
	choose({ time: "day" });
	picture(true);
	expect(amount(sea.light)).toBeGreaterThan(night);
});

test("murky water lets less light to the figure than clear", () => {
	choose({ time: "day", water: "clear" });
	picture(true);
	const clear = [...sea.light];
	choose({ time: "day", water: "murky" });
	picture(true);
	expect([...sea.light]).not.toEqual(clear);
	// Named again, the same choice changes nothing.
	const murky = [...sea.light];
	choose({ time: "day", water: "murky" });
	picture(true);
	expect([...sea.light]).toEqual(murky);
});

test("a sight chosen under way waits for a later dive", () => {
	const other = submarineSights[2]!;
	choose({ sight: other });
	picture();
	expect(sea.place!.sight).toBe(wanted);
	choose({ sight: "auto" });
	picture();
	expect(sea.place!.sight).toBe(wanted);
});

test("in a vision the whole sea is painted anew", () => {
	const painted = () =>
		picture(true).some(({ program }) =>
			program.inputs.some((one) => one.name === "uPainted"),
		);
	expect(painted()).toBe(false);
	sea.vision("hologram");
	expect(painted()).toBe(true);
	sea.vision("none");
	expect(painted()).toBe(false);
});

test("the picture follows the size of the area", () => {
	const canvas = card.gl.canvas as HTMLCanvasElement;
	expect([canvas.width, canvas.height]).toEqual([320, 180]);
	Object.assign(size, { width: 180, height: 320 });
	sea.resize();
	expect([canvas.width, canvas.height]).toEqual([180, 320]);
	expect(picture(true).at(-1)!.into).toBeNull();
	Object.assign(size, { width: 320, height: 180 });
	sea.resize();
	expect([canvas.width, canvas.height]).toEqual([320, 180]);
});

test("a lost context is reported, and the voyage still says what light it casts", async () => {
	const canvas = card.gl.canvas as HTMLCanvasElement;
	const before = woken;
	card.state.lost = true;
	await quietly(() => canvas.dispatchEvent(new Event("webglcontextlost")));
	expect(sea.lost).toBe(true);
	expect(woken).toBe(before + 1);
	expect(picture()).toEqual([]);
	expect(amount(sea.light)).toBeGreaterThan(0);
});

test("a picture that cannot be drawn gives the card up; leaving gives back what was made", async () => {
	let asked = 0;
	const host = page.host(320, 180);
	const other = createSubmarine(host, () => asked++, { seed: SEED, now: noon });
	await play(other, () => asked > 0);
	const own = page.cards.at(-1)!;
	other.render(200, false);
	// With no start told, it begins somewhere on its first dive.
	expect(other.place!.dive).toBe(0);
	const refuse = () => {
		throw new Error("the card gives out");
	};
	Object.assign(own.gl, {
		drawElements: refuse,
		drawArrays: refuse,
		drawElementsInstanced: refuse,
		drawArraysInstanced: refuse,
	});
	// (What it says of it is not this test's concern.)
	const warned = spyOn(console, "warn").mockImplementation(() => {});
	expect(other.render(200.25, false)).toBe(false);
	warned.mockRestore();
	expect(other.lost).toBe(true);
	expect(own.state.lost).toBe(true);
	expect(asked).toBe(2);
	for (const kind of ["Buffer", "VertexArray", "Renderbuffer"] as const)
		expect([kind, own.alive[kind].size]).toEqual([kind, 0]);
	other.dispose();
	expect(host.querySelector("canvas")).toBeNull();
}, 60_000);

test("without WebGL the layer is lost and throws nothing; left early, it makes nothing to keep", async () => {
	const warned = spyOn(console, "warn").mockImplementation(() => {});
	const errors = spyOn(console, "error").mockImplementation(() => {});
	page.state.webgl = false;
	let asked = 0;
	const without = createSubmarine(page.host(320, 180), () => asked++, {
		seed: SEED,
	});
	await play(without, () => asked > 0);
	expect(without.lost).toBe(true);
	expect(() => without.render(1, false)).not.toThrow();
	without.dispose();
	page.state.webgl = true;

	const rest = () => new Promise((resume) => setTimeout(resume, 30));
	const cards = page.cards.length;
	// Left before its modules have come.
	createSubmarine(page.host(320, 180), () => asked++).dispose();
	await rest();
	expect(page.cards).toHaveLength(cards);
	// Left while the hills are being made.
	const host = page.host(320, 180);
	const left = createSubmarine(host, () => asked++, { seed: SEED });
	for (let i = 0; i < 1000 && page.cards.length === cards; i++)
		await new Promise((resume) => setTimeout(resume, 1));
	left.dispose();
	await rest();
	expect(page.cards.at(-1)!.state.lost).toBe(true);
	expect(host.querySelector("canvas")).toBeNull();
	expect(asked).toBe(1);
	warned.mockRestore();
	errors.mockRestore();
}, 60_000);
