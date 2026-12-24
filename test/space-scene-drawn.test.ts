/**
 * The voyage through space as it is drawn, from its own entry on the stand-in card: what is drawn in a
 * system, in a jump and in a still picture, what the viewer's ship and a vision change, and what is
 * given back.
 */
import { afterAll, beforeAll, expect, spyOn, test } from "bun:test";
import { createSpace } from "../src/themes/space";
import { solveBridge } from "../src/themes/space/bridge";
import { createSystem } from "../src/themes/space/systems";
import { quietly } from "./quiet";
import { play, standIn, type Draw, type FakeCard } from "./stand-ins";

/** A voyage with several showpieces in its first dozen systems. */
const SEED = 849;

let page: ReturnType<typeof standIn>;
let space: ReturnType<typeof createSpace>;
let card: FakeCard;
let woken = 0;
let clock = 0;
let number = 0;
/** The area behind the figure, whose size the tests change. */
const area = document.createElement("div");
const size = { width: 320, height: 180 };
Object.defineProperties(area, {
	clientWidth: { get: () => size.width },
	clientHeight: { get: () => size.height },
});

beforeAll(async () => {
	page = standIn();
	document.body.append(area);
	space = createSpace(area, () => woken++, SEED);
	await play(space, () => woken > 0);
	card = page.cards[0]!;
}, 60_000);
afterAll(() => {
	space?.dispose();
	area.remove();
	page.restore();
});

const bridge = solveBridge({
	width: 320,
	height: 180,
	horizontal: 0.6,
	feet: 0.9,
	span: 2,
});

/** One picture, a quarter of a second on; what was drawn for it. */
function picture(still = false, aboard = false, step = 0.25) {
	const from = card.draws.length;
	clock += step;
	space.render(clock, still, aboard ? bridge : null);
	return card.draws.slice(from);
}
/** The draw of the program that has all these uniforms. */
const find = (draws: Draw[], ...names: string[]) =>
	draws.find(({ program }) =>
		names.every((name) => program.inputs.some((one) => one.name === name)),
	);
/** Jumps to the next system; gives what was drawn on the way, picture by picture. */
function jump(aboard = false) {
	space.depart(3.4);
	number++;
	const way: { tunnel: number; draws: Draw[]; light: number[] }[] = [];
	for (let i = 0; i < 29; i++) {
		const draws = picture(false, aboard);
		way.push({ tunnel: space.flight.tunnel, draws, light: [...space.light] });
	}
	return way;
}

test("the star's light falls on the figure, and a jump turns it the tunnel's pale blue", () => {
	picture();
	const { sun } = createSystem(SEED, number, true);
	expect([...space.light].slice(0, 3)).toEqual(
		sun.colour.map((c) => expect.closeTo(c, 5)),
	);
	expect(space.light[3]).toBeCloseTo(0.3, 5);
	const way = jump();
	const inside = way.filter(({ tunnel }) => tunnel === 1);
	expect(inside.length).toBeGreaterThan(5);
	expect(inside[0]!.light.slice(0, 4)).toEqual(
		[0.56, 0.68, 0.84, 0.5].map((c) => expect.closeTo(c, 5)),
	);
	// The tunnel hides the still stars; in a system they are there again.
	expect(find(inside[0]!.draws, "shows", "pole")).toBeUndefined();
	expect(find(picture(), "shows", "pole")).toBeDefined();
	// At speed the stars are streaks.
	expect(way.some(({ draws }) => find(draws, "streak", "warp"))).toBe(true);
	expect(find(picture(), "streak", "warp")).toBeUndefined();
}, 60_000);

test("each system of the voyage draws its showpiece where it is one, and only there", () => {
	const seen = new Set<string>();
	for (let i = 0; i < 11; i++) {
		jump();
		const { showpiece } = createSystem(SEED, number, true);
		const shown = find(picture(), "source", "pointed", "haze");
		expect(!!shown).toBe(!!showpiece);
		if (!showpiece) continue;
		seen.add(showpiece.kind);
		// A galaxy and a star cluster have stars of their own, gathered into a picture.
		expect(shown!.program.uniforms.get("pointed")).toBe(
			showpiece.kind === "galaxy" ? 1 : showpiece.kind === "globular" ? 2 : 0,
		);
		// Worked out on in later pictures.
		expect(find(picture(), "source", "pointed", "haze")).toBeDefined();
	}
	expect(seen.size).toBeGreaterThan(3);
}, 60_000);

test("aboard the viewer's own ship is drawn over it all, its projector where the bridge has one", () => {
	const without = picture();
	expect(find(without, "deck", "pad")).toBeUndefined();
	const aboard = picture(false, true);
	const hull = find(aboard, "deck", "pad")!.program.uniforms;
	expect(hull.get("deck")).toEqual([bridge.deck.left, bridge.deck.right]);
	expect(hull.get("eye")).toBeCloseTo(bridge.eye);
	expect((hull.get("pad") as number[])[3]).toBe(bridge.pad ? 1 : 0);
	// It goes with the ship through a jump.
	const way = jump(true);
	expect(way.every(({ draws }) => find(draws, "deck", "pad"))).toBe(true);
}, 60_000);

test("a still picture stays as it is, and in a vision the whole of it is painted anew", () => {
	const still = () => {
		const draws = picture(true, true);
		return draws.map(({ count, instances }) => [count, instances]);
	};
	const first = still();
	expect(still()).toEqual(first);
	const light = [...space.light];
	picture(true, true, 100);
	expect([...space.light]).toEqual(light);
	expect(space.render(clock, true)).toBe(false);
	expect(space.render((clock += 0.25), false)).toBe(true);

	space.vision("wireframe");
	const seen = picture(true, true);
	expect(find(seen, "uScene", "uDepth", "uPainted")).toBeDefined();
	space.vision("none");
	expect(find(picture(true, true), "uScene", "uDepth")).toBeUndefined();
}, 60_000);

test("in a narrow area the same voyage is composed anew, and its pictures follow the size", () => {
	const canvas = card.gl.canvas as HTMLCanvasElement;
	expect([canvas.width, canvas.height]).toEqual([320, 180]);
	const light = () => {
		picture(true);
		return [...space.light];
	};
	const wide = light();
	Object.assign(size, { width: 180, height: 320 });
	space.resize();
	expect([canvas.width, canvas.height]).toEqual([180, 320]);
	// The same star, seen from a picture composed for this shape.
	const narrow = light();
	expect(narrow.slice(0, 4)).toEqual(wide.slice(0, 4));
	expect(narrow.slice(4)).not.toEqual(wide.slice(4));
	Object.assign(size, { width: 320, height: 180 });
	space.resize();
	expect(light()).toEqual(wide);
}, 60_000);

test("a lost context is reported once, and nothing is drawn after it", async () => {
	const before = woken;
	const canvas = card.gl.canvas as HTMLCanvasElement;
	await quietly(() => {
		canvas.dispatchEvent(new Event("webglcontextlost"));
		canvas.dispatchEvent(new Event("webglcontextlost"));
	});
	expect(space.lost).toBe(true);
	expect(woken).toBe(before + 1);
	expect(picture()).toEqual([]);
});

test("a picture that cannot be drawn gives up the card and reports the layer lost", async () => {
	let asked = 0;
	const other = createSpace(page.host(320, 180), () => asked++, SEED);
	await play(other, () => asked > 0);
	const own = page.cards.at(-1)!;
	Object.assign(own.gl, {
		drawElements: () => {
			throw new Error("the card gives out");
		},
		drawArrays: () => {
			throw new Error("the card gives out");
		},
	});
	const warned = spyOn(console, "warn").mockImplementation(() => {});
	expect(other.render(100, false)).toBe(false);
	expect(warned).toHaveBeenCalled();
	warned.mockRestore();
	expect(other.lost).toBe(true);
	expect(own.state.lost).toBe(true);
	expect(asked).toBe(2);
	other.dispose();
}, 60_000);

test("without WebGL the layer is lost and throws nothing; left before it is made, it makes nothing", async () => {
	page.state.webgl = false;
	const warned = spyOn(console, "warn").mockImplementation(() => {});
	const errors = spyOn(console, "error").mockImplementation(() => {});
	let asked = 0;
	const without = createSpace(page.host(320, 180), () => asked++, SEED);
	await play(without, () => asked > 0);
	expect(without.lost).toBe(true);
	expect(() => without.render(1, false)).not.toThrow();
	without.dispose();
	warned.mockRestore();
	errors.mockRestore();
	page.state.webgl = true;

	const cards = page.cards.length;
	const host = page.host(320, 180);
	const left = createSpace(host, () => asked++, SEED);
	left.dispose();
	await new Promise((resume) => setTimeout(resume, 50));
	expect(page.cards).toHaveLength(cards);
	expect(host.querySelector("canvas")).toBeNull();
	expect(asked).toBe(1);
}, 60_000);

test("leaving gives back everything that was made on the card", async () => {
	let asked = 0;
	const host = page.host(320, 180);
	const other = createSpace(host, () => asked++, SEED);
	await play(other, () => asked > 0);
	const own = page.cards.at(-1)!;
	for (let i = 0; i < 4; i++) other.render(100 + i / 4, false, bridge);
	other.vision("voxel");
	other.render(101, true, bridge);
	other.dispose();
	expect(host.querySelector("canvas")).toBeNull();
	expect(own.state.lost).toBe(true);
	// What it made it deleted; what three.js keeps for itself goes with the context.
	for (const kind of ["Buffer", "VertexArray", "Renderbuffer"] as const)
		expect([kind, own.alive[kind].size]).toEqual([kind, 0]);
}, 60_000);
