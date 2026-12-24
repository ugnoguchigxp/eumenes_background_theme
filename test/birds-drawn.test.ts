import { afterAll, beforeAll, expect, test } from "bun:test";
import { PerspectiveCamera, Scene, WebGLRenderer, type Mesh } from "three";
import { birdNames } from "../src/parts/birds/kinds";
import { birdStock } from "../src/parts/birds/load";
import type { Haunt, Watcher } from "../src/parts/birds/passing";
import { createSceneBirds } from "../src/parts/birds/three";
import { flightPassage } from "../src/themes/flight/birds";
import { quietly } from "./quiet";
import { standIn } from "./stand-ins";

let page: ReturnType<typeof standIn>;
beforeAll(() => {
	page = standIn();
});
afterAll(() => page.restore());

const scene = () =>
	createSceneBirds({ uniforms: {}, passage: flightPassage, seed: 4 });
const watcher: Watcher = {
	eye: [0, 40, 0],
	forward: [0, -1],
	half: 0.7,
	velocity: [0, 0],
};
const haunt: Haunt = {
	birds: { gull: 1, crow: 1 },
	lively: 1,
	top: () => 0,
};
/** Waits until the files have been read and put into `birds`. */
async function filled(birds: ReturnType<typeof scene>) {
	await birdStock();
	for (let i = 0; i < 200 && !birds.group.children.length; i++)
		await new Promise((resume) => setTimeout(resume, 5));
}
const shown = (birds: ReturnType<typeof scene>) =>
	(birds.group.children as Mesh[]).map(
		(mesh) => (mesh.geometry as { instanceCount?: number }).instanceCount ?? 0,
	);

// (Comes first: once read, the files are kept for the page.)
test("a scene that cannot read the birds goes on without, and the next one tries again", async () => {
	const read = globalThis.fetch;
	globalThis.fetch = (async () =>
		new Response("", { status: 404 })) as unknown as typeof fetch;
	const [without, left] = [scene(), scene()];
	left.dispose();
	const said = await quietly(() => expect(birdStock()).rejects.toThrow("404"));
	// (Not of the scene that was left meanwhile.)
	expect(said).toEqual([expect.stringMatching(/^Birds unavailable: .*404/)]);
	globalThis.fetch = read;
	without.update(watcher, haunt, 1);
	expect(without.group.children).toHaveLength(0);
	expect(without.nearest).toBe(Number.POSITIVE_INFINITY);
	without.dispose();
	const next = scene();
	await filled(next);
	expect(next.group.children).toHaveLength(birdNames.length);
	next.dispose();
}, 30_000);

test("birds come by after a while, only of the kinds that live there, and are let go on demand", async () => {
	const birds = scene();
	await filled(birds);
	expect(shown(birds)).toEqual(birdNames.map(() => 0));
	for (let i = 0; i < 4000 && !shown(birds).some(Boolean); i++)
		birds.update(watcher, haunt, 0.25);
	const about = shown(birds);
	expect(about.some(Boolean)).toBe(true);
	about.forEach((count, i) => {
		if (count) expect(["gull", "crow"]).toContain(birdNames[i]!);
	});
	for (let i = 0; i < 400 && birds.nearest === Number.POSITIVE_INFINITY; i++)
		birds.update(watcher, haunt, 0.25);
	expect(Number.isFinite(birds.nearest)).toBe(true);
	// The card draws them from the pictures and poses it was given.
	const renderer = new WebGLRenderer({
		canvas: document.createElement("canvas"),
	});
	const world = new Scene().add(birds.group);
	renderer.render(world, new PerspectiveCamera());
	expect(page.cards[0]!.draws.some(({ instances }) => instances > 0)).toBe(
		true,
	);
	birds.clear(9);
	birds.update(watcher, haunt, 0);
	expect(shown(birds)).toEqual(birdNames.map(() => 0));
	birds.dispose();
	expect(page.cards[0]!.alive.Program.size).toBe(0);
	renderer.dispose();
}, 30_000);

test("a scene left before the files are read gets no birds", async () => {
	const birds = scene();
	birds.dispose();
	await birdStock();
	await new Promise((resume) => setTimeout(resume, 5));
	expect(birds.group.children).toHaveLength(0);
});
